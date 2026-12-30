// =====================================================================
// หน้าจอแจ้งเตือนกลาง: รับเหตุการณ์จากทุกระบบ (n:note = {res, text, ok} หรือ {res, ev, d}) แล้ววาดแบบเดียวกัน
// ริบบิ้นซ้าย = card · กระดาษล่างจอ = paper · แถบกลางจอ = tape · ที่เหลือออกแบบเฉพาะเรื่อง
// =====================================================================
(() => {
  "use strict";
  const C = window.NoteCore, IC = window.NoteIcons, RB = window.NoteRibbon;
  const $ = (i) => document.getElementById(i), S = $("stage");
  const parse = (d) => { if (typeof d !== "string") return d; try { return JSON.parse(d); } catch { return null; } };
  const on = (n, f) => window.addEventListener(n, (e) => { try { f(parse(e.detail)); } catch (x) { report(`${n}: ${x && x.message}`); } });
  const send = (n, d) => { if (typeof window.callEvent === "function") window.callEvent(n, JSON.stringify(d === undefined ? {} : d)); };
  const report = (t) => { console.warn(t); send("n:error", { msg: String(t).slice(0, 200) }); };
  const mmss = (s, pad) => `${pad ? String(Math.floor(s / 60)).padStart(2, "0") : Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const left = (end) => Math.max(0, Math.ceil((end - Date.now()) / 1000));
  const nf = (n) => Number(n || 0).toLocaleString("en-US");
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

  // ---------------- ขนาดที่แอดมินตั้ง (%) ----------------
  // ใช้ zoom ทั้งชิ้น ตำแหน่งจึงต้องหารกลับให้ระยะจากขอบจอคงเดิม · trySz = { id, pct } กำลังลองดู ยังไม่บันทึก
  const sheet = document.head.appendChild(el("style")); let size = {}, trySz = null, tryT = 0, cards = 4, cardR = 1, sideZ = 1;
  function sizes() {
    const P = (id) => (trySz && trySz.id === id ? trySz.pct : C.sizeOf(size, id)) / 100, px = (v, z) => `${+(v / z).toFixed(2)}px`, n3 = (v) => +v.toFixed(4);
    const a = P("ban"), f = P("flag"), t = P("tape"), u = P("clue"), r = sideZ = P("side"), c = cardR = P("list") / 0.7, under = 20 + 160 * a, carH = 150 * t;   // under = ใต้ริบบิ้นประกาศ
    sheet.textContent = `#stage #ban{zoom:${n3(1.25 * a)}}
#stage #list{width:${n3(174 * c)}px;gap:${n3(6 * c)}px;height:var(--lh,318px)}#stage #list .n{zoom:${n3(0.49 * c)}}
#stage #low .p{zoom:${n3(P("low"))}}
#stage :is(#que,#dgn,#rsf){zoom:${f};right:${px(20, f)};top:${px(80, f)}}#stage:has(#que:not([hidden])) #rsf{right:${n3(20 / f + 148)}px}#stage:has(#dgn:not([hidden])) #rsf{right:${n3(20 / f + 180)}px}
#stage :is(#car,#poi,#bit,#fir,#lob,.ringf){zoom:${t}}#stage .ringf{bottom:${px(120, t)}}#stage #poi{top:${px(85, t)}}#stage #car{top:${px(22, t)}}#stage #car:not([hidden])~#poi{top:${px(22 + carH, t)}}
#stage.b-on :is(#car,#poi){top:${px(under, t)}}#stage.b-on #car:not([hidden])~#poi{top:${px(under + carH, t)}}#stage.b-on :is(#bit,#fir){top:${px(Math.max(225, under), t)}}#stage.b-on #lob{top:${px(Math.max(153, under), t)}!important}
#stage #clu{zoom:${u}}#stage.b-on #clu{top:${px(Math.max(225, under), u)}}
#stage #rac{zoom:${r};right:${px(26, r)};top:${px(98, r)}}`;
  }
  sizes();

  // ---------------- เวที: สูง 900 เสมอ กว้างตามสัดส่วนจอ ----------------
  let k = 1, chat = { x: 20, y: 42 }, owl = false;
  function place() {
    k = innerHeight / 900; S.style.width = `${innerWidth / k}px`; S.style.transform = `scale(${k})`;
    // ป้ายซ้ายอยู่ใต้ช่องพิมพ์ของแชทเสมอ (คิดรวมช่องพิมพ์แม้ปิดอยู่) · นกฮูกมา = แชทและป้ายเลื่อนลง
    const W = innerWidth / k, x = Math.min(Math.max(24, chat.x / 1.2 + 7), Math.max(24, W - 106 - 174 * Math.max(1, cardR)));
    let y = (chat.y + 276) / 1.2 + 15 + (owl ? 135 : 0);
    if (y + 318 > 890) y = Math.max(20, chat.y / 1.2 - 330);
    // ป้ายใหญ่กว่าเดิม: ใช้ที่เพิ่ม แต่ไม่ทับหลอดเลือดล่างซ้าย · ไม่พอ = ลดจำนวนใบที่ขึ้นพร้อมกัน
    let h = 318; if (cardR > 1) { const up = y + 318 < chat.y / 1.2; h = Math.max(318, Math.min(318 * cardR, up ? y + 318 - 20 : 770 - y)); if (up) y = y + 318 - h; }
    cards = Math.max(1, Math.min(4, Math.floor((h + 6) / (79 * cardR)))); S.style.setProperty("--lh", `${Math.round(h)}px`);
    S.style.setProperty("--lx", `${Math.round(x)}px`); S.style.setProperty("--ly", `${Math.round(y)}px`);
  }
  addEventListener("resize", place); place();

  // ---------------- กติกา ----------------
  let rules = C.merged(null), byId = new Map(), off = new Set();
  const setRules = (l) => { rules = l; byId = new Map(l.map((r) => [r.id, r])); };
  setRules(rules);
  const allow = (id) => !off.has(id);
  const told = new Set();   // ข้อความใหม่ที่บอกเซิร์ฟไปแล้วรอบนี้

  // ---------------- ริบบิ้นซ้าย ----------------
  function slide(change) {
    const Q = $("list"), T = (q) => q.getBoundingClientRect().top, old = [...Q.children].map((q) => [q, T(q)]);
    change(); if (calm) return;
    const z = k * (parseFloat(getComputedStyle(Q.lastElementChild || Q).zoom) || 1);
    for (const [q, t] of old) { if (q.parentNode !== Q) continue; const d = (t - T(q)) / z; if (Math.abs(d) > 1) q.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,.8,.3,1)" }); }
  }
  function life(e, ms) { clearTimeout(e._t); e._t = setTimeout(() => { e.classList.add("out"); setTimeout(() => slide(() => e.remove()), 300); }, ms); }
  // จำนวนต่อท้ายข้อความ (x3) ไม่ให้ตัดบรรทัดกลางจำนวน
  function words(box, t) { const m = /^(.*\S)\s+(x[\d,]+)$/.exec(t); box.replaceChildren(document.createTextNode(m ? `${m[1]} ` : t)); if (m) box.append(el("i", "nb", m[2])); }
  // บรรทัดเล็กใต้ข้อความ: ขึ้นบรรทัดใหม่ได้เฉพาะตรง · ไม่ตัดกลางชื่อกับจำนวน
  function parts(t) { const m = el("small"); t.split(" · ").forEach((x, i, a) => m.append(el("i", "", i < a.length - 1 ? `${x} ·` : x), " ")); return m; }
  function draw(e) {
    const o = e._o;
    words(e.querySelector("span"), C.fill(o.rule.text, { ...o.vars, ...(o.qty != null ? { "จำนวน": nf(o.qty) } : {}) }));
    let m = e.querySelector("em"); const again = o.qty == null && o.times > 1;
    if (again && !m) { m = el("em"); e.querySelector(".tx").append(m); }
    if (m) m.textContent = `x${o.times}`;
    e.classList.toggle("hasq", again);
  }
  // o = { rule, vars, qty (รวมยอดได้), img }
  function card(o) {
    const r = o.rule, Q = $("list"), gold = r.col === "gold", key = JSON.stringify([r.id, r.text, r.col, o.vars]), ms = r.sec * 1000;
    const old = [...Q.children].find((q) => q._key === key && !q.classList.contains("out"));
    if (old) {
      if (old._o.qty != null) old._o.qty += o.qty || 0; old._o.times++; draw(old);
      if (old !== Q.lastElementChild) slide(() => Q.append(old));
      old.classList.remove("nud"); void old.offsetWidth; old.classList.add("nud"); life(old, ms); return;
    }
    const e = el("div", `n ${gold ? "gift" : r.col}`), pic = el("div", gold ? "pic" : "i"), tx = el("div", "tx");
    // รูปที่ระบบส่งมา (ของในกระเป๋า) → รูปที่แอดมินเลือกจากคลัง → ไอคอน · โหลดไม่ได้ = ใช้อันถัดไป
    const src = [o.img, C.imgSrc(r.img)].filter(Boolean), art = () => { const u = src.shift(); if (!u) { pic.innerHTML = IC.icon(r.ic); return; } const m = new Image(); m.alt = ""; m.onerror = art; m.src = u; pic.replaceChildren(m); }; art();
    tx.append(el("b", "", r.head || r.sys), el("span")); e.append(pic, tx);
    if (r.sub) tx.append(parts(C.fill(r.sub, o.vars)));
    e._key = key; e._o = { ...o, times: 1 }; draw(e);
    slide(() => { Q.append(e); [...Q.children].filter((q) => !q.classList.contains("gone")).slice(0, -cards).forEach((q) => { clearTimeout(q._t); q.classList.add("out", "gone"); setTimeout(() => q.remove(), 320); }); });
    life(e, ms);
  }
  // ได้ของหลายอย่างพร้อมกัน: ขึ้นไม่เกิน 4 ใบ ที่เหลือรอทีละใบ
  let gq = [], gt = 0, gw = 0;
  function pump() { if (!gq.length) { clearInterval(gt); gt = 0; return; } if ($("list").children.length < cards || ++gw >= 6) { gw = 0; show(...gq.shift()); } }
  function many(list) { gq.push(...list); if (gq.length > 40) gq = gq.slice(-40); if (!gt) { gt = setInterval(pump, 220); pump(); } }

  // ---------------- กระดาษล่างจอ ----------------
  let paperT = 0;
  function paper(o) {
    const r = o.rule, Q = $("low"), blink = r.bl;
    Q.querySelectorAll(".msg").forEach((x) => x.remove());
    // steal = ป้ายเตือน (ซ่อนกระดาษอื่นระหว่างนี้ ยกเว้นของในมือ)
    const e = el("div", `p spot ${blink ? "steal slow" : "say"} msg t-${r.col}`); if (blink && r.col === "blue") e.classList.add("blue");
    const box = el("div"), s = el("span"); words(s, o.text != null ? o.text : C.fill(r.text, o.vars)); box.append(s); if (o.sub) box.append(el("small", "", o.sub));
    if (o.near) { e.classList.add("near"); e.classList.remove("say"); }
    if (blink) s.style.color = { red: "#a3170f", blue: "#1d5c96", green: "#1f6b2e", brown: "#4a2c14" }[r.col];
    e._id = r.id; e.append(box); Q.append(e); clearTimeout(paperT); paperT = setTimeout(() => e.remove(), r.sec * 1000);
    return e;
  }

  // ---------------- แถบกลางจอ (ต่อคิวทีละใบ) ----------------
  let tq = [], cur = null, tapeT = 0, tapeI = 0;
  function tapeNext() {
    const x = tq.shift() || null, B = $("clu"); clearTimeout(tapeT); clearInterval(tapeI); B.hidden = true; cur = x; if (!x) return;
    void B.offsetWidth;
    const put = () => { const d = x.live ? x.live() : x; B.querySelector("b").textContent = d.head || ""; B.querySelector("span").textContent = d.text || ""; const m = B.querySelector("small"); m.textContent = d.sub || ""; m.hidden = !d.sub; };
    put(); if (x.live) tapeI = setInterval(put, 500);
    B.hidden = false; tapeT = setTimeout(tapeNext, x.ms);
  }
  function tape(x, first) {
    if (first) { tq = tq.filter((q) => q.id !== x.id); tq.unshift(x); return tapeNext(); }
    if (tq.length < 6) tq.push(x); if (!cur) tapeNext();
  }
  function tapeDrop(id) { tq = tq.filter((q) => q.id !== id); if (cur && cur.id === id) tapeNext(); }

  // ---------------- วาดตามกติกา ----------------
  function show(id, vars, o) {
    const r = typeof id === "string" ? byId.get(id) : id; if (!r || r.on === false) return;
    const x = { rule: r, vars: vars || {}, ...(o || {}) };
    if (r.st === 2) { const v = { ...x.vars, ...(x.qty != null ? { "จำนวน": nf(x.qty) } : {}) }; return tape({ id: r.id, head: C.fill(r.head || r.sys, v), text: C.fill(r.text, v), sub: C.fill(r.sub, v), ms: r.sec * 1000 }); }
    if (r.st === 1) return paper({ ...x, vars: { ...x.vars, ...(x.qty != null ? { "จำนวน": nf(x.qty) } : {}) } });
    card(x);
  }
  function text(p) {
    if (!p.text) return;
    const c = C.classify(rules, p); if (!c.text) return;
    if (!c.known) { const key = `${p.res}|${C.keyOf(c.text)}`; if (!told.has(key) && told.size < 300) { told.add(key); send("n:seen", { res: p.res, text: c.text.slice(0, 160), ok: C.okOf(p) }); } }
    show(c.rule, c.vars);
  }
  // เก็บแจ้งเตือนข้อนี้ทันที (ทุกแบบที่แอดมินเลือกได้)
  function drop(id) {
    $("low").querySelectorAll(".msg").forEach((x) => { if (x._id === id) x.remove(); }); tapeDrop(id);
    for (const q of [...$("list").children]) if (q._o && q._o.rule.id === id) life(q, 0);
  }
  // ของ 1 อย่าง → การ์ด (เงินใช้กติกาเงิน)
  const gain = (it, gift) => (it.money
    ? [gift ? "giftmoney" : "money", { "สกุลเงิน": it.label || "ซิกเกิ้ล" }, { qty: Number(it.qty) || 0 }]
    : [gift ? "giftitem" : "item", { "ของ": C.strip(it.label) }, { qty: Math.max(1, Number(it.qty) || 1), img: it.img || it.image || "" }]);
  const TIER = { common: "ปลาธรรมดา", rare: "ปลาหายาก", legend: "ปลาตำนาน" };

  // ---------------- แบบเฉพาะเรื่อง ----------------
  const T = {};   // ตัวจับเวลาของแต่ละป้าย
  const stop = (n) => { clearTimeout(T[n]); clearInterval(T[n + "I"]); };
  const hide = (n) => { stop(n); $(n).hidden = true; };
  const loop = (n, f, ms) => { stop(n); f(); $(n).hidden = false; T[n + "I"] = setInterval(f, ms); };

  // ธงรีเซิร์ฟใช้ลายเดียวกับธงคิวคัดสรร ไม่มีรูปหมวก (ไล่สีต้องแยก id เพราะสีคนละชุด)
  { const v = $("que").querySelector("svg").cloneNode(true); v.querySelector('[style*="--ha"]').remove(); $("rsf").prepend(v); v.outerHTML = v.outerHTML.replace(/(id="|url\(#|url\(&quot;#)q(?=[fsrw]\b)/g, "$1rq"); }

  let hunt = null, huntEnd = 0, far = "";
  const FAR = { up: "สมบัติอยู่ชั้นบน", down: "สมบัติอยู่ชั้นล่าง", here: "อยู่แถวนี้ มองหาหีบเรืองแสง", far: "ไกลมาก", mid: "ไกล", near: "ใกล้แล้ว" };
  function clue(ms) {
    const r = byId.get("clue"); if (!hunt || !(ms > 0) || !r || r.on === false) return tapeDrop("clue");
    tape({ id: "clue", ms, live: () => { const v = { "คำใบ้": hunt ? hunt.clue || "" : "", "ระยะ": FAR[far] || "ตามรอยเท้าไป" }, s = huntEnd ? left(huntEnd) : 0; return { head: C.fill(r.head, v), text: C.fill(r.text, v), sub: s ? `เหลือเวลาเคอร์ฟิว ${mmss(s)}` : "" }; } }, true);
  }
  function carry(c) {
    if (!c || !allow("carry")) return void ($("car").hidden = true);
    const B = $("car"); B.querySelector("b").textContent = `หิ้วสมบัติ ${c.label || ""}`; B.querySelector("span").textContent = "หนีกลับปราสาทหรือฮอกส์มี้ด"; B.querySelector("small").textContent = "ถ้าล้มหรือวาร์ป ห่อสมบัติจะหล่น"; B.hidden = false;
  }
  function poison(sec) {
    if (!(sec > 0) || !allow("poison")) return hide("poi");
    const end = Date.now() + sec * 1000; loop("poi", () => { const l = left(end); if (!l) return void setTimeout(() => hide("poi"), 0); $("poi").lastElementChild.textContent = `ติดพิษ ${mmss(l)}`; }, 250);
  }
  function first(d) {
    const B = $("fir"), im = B.querySelector("img"); hide("bit"); im.hidden = !d.image; if (d.image) im.src = d.image;
    B.querySelector("span").textContent = `ได้${C.strip(d.label) || "ปลา"}ตัวแรก!`; B.querySelector("small").textContent = TIER[d.tier] || ""; stop("fir"); B.hidden = false; T.fir = setTimeout(() => hide("fir"), 5000);
  }
  function bite(sec) {
    hide("fir"); const B = $("bit"), i = B.querySelector("i"); B.hidden = false; i.getAnimations().forEach((x) => x.cancel());
    i.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: sec * 1000, fill: "forwards" }); stop("bit"); T.bit = setTimeout(() => hide("bit"), sec * 1000);
  }
  function dungeon(s) {
    if (!s || !allow("dungeon")) return hide("dgn");
    const B = $("dgn"), q = (x) => B.querySelector(x), b = s.boss, end = Date.now() + (Number(b && b.nextIn) || 0) * 1000;
    q("b").textContent = C.strip(s.name); q("span").textContent = s.total ? s.alive : ""; q("small").textContent = s.total ? `มอนเหลือ จาก ${s.total}` : s.lowLv ? `ต้องเลเวล ${s.minLv} ขึ้นไป` : "";
    const hp = b && b.alive && b.hp != null; q("u").hidden = !hp; if (hp) q("i").style.width = `${Math.max(0, Math.min(100, b.hp))}%`;
    loop("dgn", () => { q("em").textContent = !b ? "" : b.alive ? `${C.strip(b.name)}${b.hp != null ? ` ${b.hp}%` : ""}` : `บอสเกิดใน ${mmss(left(end))}`; }, 500);
    B.classList.toggle("wait", !$("que").hidden); if (!$("que").hidden) B.hidden = true;
  }
  let lastDgn = null, wasQueued = false;
  function queue(d) {
    const n = Number(d && d.pos) || 0;
    if (n > 0 && allow("queue")) { wasQueued = true; hide("dgn"); const B = $("que"); B.querySelector("span").textContent = n; B.querySelector("small").textContent = d.size ? `จาก ${d.size} คน` : ""; B.hidden = false; return; }
    hide("que"); if (d && !d.off && n === 0 && wasQueued) show("sort"); wasQueued = false; dungeon(lastDgn);
  }
  function lobby(d) {
    if (!d || d.off) return hide("lob");
    const B = $("lob"), end = Date.now() + (Number(d.sec) || 0) * 1000; tapeDrop("racesoon");
    B.querySelector("b").textContent = `เตรียมแข่ง ${C.strip(d.track)}`; B.querySelector("p").textContent = `ผู้แข่ง ${(d.names || []).join(", ")}`; B.querySelector("small").textContent = d.first ? "กด F อีกครั้งเพื่อเริ่มเลย" : "";
    loop("lob", () => { const l = left(end); B.querySelector("span").textContent = l || "ไป!"; B.querySelector("small").hidden = !l || !d.first; if (!l && !T.lob0) T.lob0 = setTimeout(() => { T.lob0 = 0; if (Date.now() >= end) hide("lob"); }, 1500); }, 200);
  }
  // ธงแดงเวลานับถอยหลังก่อนรี / ปิดเซิร์ฟ: เซิร์ฟส่งซ้ำเรื่อยๆ (คนเข้าใหม่จะได้เห็นด้วย) · รอให้ริบบิ้นประกาศหายก่อนค่อยขึ้น
  // 10 วินาทีสุดท้าย (last): ธงสั่นทุกวินาที ขึ้นเสมอแม้ปิดธงไว้หรือเปิดหน้าต่างอื่น · ครบแล้วค้าง 0:00 จนเซิร์ฟดับ ถ้าไม่ดับใน 20 วินาที = เก็บ
  let fEnd = 0, fLast = false;
  function flag(d) {
    const sec = Number(d && d.sec) || 0, now = Date.now(); if (!(sec > 0)) { if (fLast && !(d && d.last) && now > fEnd - 2000) return; fEnd = 0; fLast = false; return hide("rsf"); }
    const B = $("rsf"), q = (x) => B.querySelector(x), end = now + sec * 1000; if (!fEnd || Math.abs(end - fEnd) > 1500) { fEnd = end; fLast = false; } if (d.last) fLast = true;
    B.classList.toggle("try", !!d.try); let was = -1;
    const put = (e, t, px) => { if (e.textContent === t && e.dataset.ok) return; e.textContent = t; e.style.fontSize = `${px}px`; if (!B.hidden && e.scrollWidth) { while (px > 8 && e.scrollWidth > e.clientWidth) e.style.fontSize = `${--px}px`; e.dataset.ok = 1; } };
    const tick = () => {
      const l = left(fEnd), hot = fLast && l <= 10; if (!l && Date.now() > fEnd + (!fLast ? 0 : d.try ? 1500 : 20000)) { fEnd = 0; fLast = false; B.classList.remove("hot"); return hide("rsf"); }
      B.classList.toggle("hot", hot); B.hidden = !hot && (rsWait() || (!d.try && !allow("rsflag"))); q("span").textContent = mmss(l); put(q("b"), String(d.head || ""), 14); put(q("small"), String(d.sub || ""), 12);
      if (hot && l && l !== was && B.animate && !matchMedia("(prefers-reduced-motion:reduce)").matches) { const a = l <= 3 ? 9 : 5; B.animate([0, 1, -.85, .6, -.35, .15, 0].map((k) => ({ transform: `rotate(${k * a}deg)` })), { duration: 800, easing: "ease-in-out" }); }
      was = l;
    };
    for (const x of ["b", "small"]) delete q(x).dataset.ok;
    stop("rsf"); T.rsfI = setInterval(tick, 100); tick();
  }
  // Portkey_Status รุ่นเก่าส่งมาแค่ {sec, stop}
  const count = (d) => flag({ ...d, head: (d && d.head) || `เซิร์ฟจะ${d && d.stop ? "ปิด" : "รี"}ใน`, last: 1 });
  function result(d) {
    if (!d || d.off || (!d.try && !allow("result"))) return hide("rac");
    hide("lob"); const B = $("rac"); B.replaceChildren();
    const add = (p, t, c, x) => { const e = el(t, c, x); p.append(e); return e; }, row = (c, a, b, n) => { const e = add(B, "div", `r ${c}`); if (n) add(e, "em", "", n); add(e, "span", "", a); add(e, "b", "", b); };
    add(B, "h4", "", d.finished ? "เข้าเส้นชัยแล้ว!" : "จบการแข่ง");
    const m = add(B, "div", "tm"); add(m, "small", "", `${C.strip(d.track)} · ผ่าน ${Number(d.rings) || 0}${d.total ? ` จาก ${Number(d.total)}` : ""} ห่วง`); add(m, "strong", "", d.time || ""); if (d.record) add(m, "i", "", "สถิติใหม่ของสนามนี้");
    if ((d.lines || []).length || d.payLabel) add(B, "h5", "", "รางวัล");
    for (const [a, v] of d.lines || []) row("", C.strip(a), `+${nf(v)}`);
    if (d.payLabel) row("sum", "รวม", `+${C.strip(d.payLabel)}`);
    if (d.note) add(B, "p", "", C.strip(d.note));
    if (!d.test && d.finished && d.perDay > 0) add(B, "p", "", `รับรางวัลสนามนี้วันนี้แล้ว ${Number(d.today) || 0} จาก ${Number(d.perDay)} รอบ`);
    if ((d.top || []).length) { add(B, "h5", "", "อันดับสนามนี้"); for (const t of d.top) row(`top${t.me ? " me" : ""}`, t.name, t.time, t.n); }
    stop("rac"); B.style.zoom = ""; B.hidden = false; const h = B.getBoundingClientRect().height / k; if (h > 788) B.style.zoom = sideZ * 788 / h;   // ยาวเกินจอ = ย่อให้พอดี
    T.rac = setTimeout(() => hide("rac"), 15000);
  }
  function ring(d) {
    if (!allow("ring")) return; document.querySelectorAll(".ringf").forEach((x) => x.remove());
    const e = el("div", "ringf"), t = `ห่วง ${d.n}${d.total ? ` / ${d.total}` : ""}`; if (d.pts > 0) e.append(el("b", "", `+${nf(d.pts)} พ้อยท์`), ` · ${t}`); else e.append(t);
    S.append(e); setTimeout(() => e.remove(), 1800);
  }
  function mic(d) {
    if (!allow("mic")) return; const B = $("mtp"); B.className = `t${Number(d.tier) || 0}`; B.textContent = "ปรับระดับการพูด"; B.hidden = false;
    B.getAnimations().forEach((x) => { x.cancel(); x.play(); }); stop("mtp"); T.mtp = setTimeout(() => hide("mtp"), 2000);
  }
  function hand(d) {
    $("low").querySelectorAll(".hand").forEach((x) => x.remove()); if (!d || !d.label || !allow("hand")) return;
    const e = el("div", "p spot hand"); e.append(el("span", "", `ถือ ${C.strip(d.label)}`), el("kbd", "", d.key || "X"), el("small", "", "เลิกถือ")); $("low").prepend(e);
  }
  // แผงซ้าย: วางร้าน / ปรับตำแหน่งท่า
  function panel(d) {
    const B = $("bld"); if (!d || d.off) { B.hidden = true; return; }
    B.replaceChildren(el("b", "", d.head), el("strong", "", d.name), el("p", "", d.note)); const L = el("dl");
    for (const [ks, t] of d.rows || []) { const a = el("dt"); for (const x of ks) a.append(el("kbd", "", x)); L.append(a, el("dd", "", t)); }
    B.append(L); B.hidden = false;
  }
  // หมดสติ
  let downEnd = 0;
  function down(sec) {
    if (!(sec > 0)) { if (!$("dwn").hidden) hide("dwn"); S.classList.remove("faint"); downEnd = 0; return; }
    const end = Date.now() + sec * 1000; if (!downEnd || Math.abs(end - downEnd) > 1500) downEnd = end; if (!$("dwn").hidden) return;
    S.classList.add("faint"); loop("dwn", () => { $("dwn").querySelector("span").textContent = mmss(left(downEnd), true); }, 250);
  }
  // ประกาศ: ต่อคิวทีละหน้า
  let bq = [], annT = 0, annOn = false, annRs = false;   // annRs = ริบบิ้นที่ขึ้นอยู่เป็นเรื่องรีเซิร์ฟ
  const rsWait = () => (annOn && annRs) || bq.some((x) => x.rs);
  function annNext() {
    const x = bq.shift(), B = $("ban"); clearTimeout(annT); annOn = !!x; annRs = !!(x && x.rs); S.classList.toggle("b-on", annOn); if (!x) { B.style.display = "none"; B.replaceChildren(); return; }
    const lead = x.text.length - x.text.trimStart().length, t = x.text.slice(lead), from = x.from + lead; if (!t) return annNext();
    const rest = RB.page(B, t, x.st, from), n = t.length - rest.length; if (rest.trim()) bq.unshift({ ...x, text: rest, from: from + n });
    annT = setTimeout(annNext, Math.min(15000, Math.max(6000, n * 75)));
  }
  function announce(d) { const t = C.lines(d.text).slice(0, 300); if (!t) return; bq.push({ text: t, st: C.cleanRuns(d.st, t.length), from: 0 }); if (bq.length > 8) bq = bq.slice(-8); if (!annOn) annNext(); }
  // ประกาศเรื่องรีเซิร์ฟ: แทนอันก่อนหน้าทันที และแซงประกาศทั่วไปที่รอคิวอยู่
  function rsBan(d) {
    const t = C.lines(d.text).slice(0, 300), was = annOn && annRs; bq = bq.filter((x) => !x.rs);
    if (t && (d.try || allow("rsban"))) bq.unshift({ text: t, st: C.cleanRuns(d.st, t.length), from: 0, rs: true });
    if (was || !annOn) annNext();
  }

  // ---------------- เหตุการณ์ของแต่ละระบบ ----------------
  const kindText = (res, d) => text({ res, text: d.msg, ok: d.kind });
  const EV = {
    // กลาง
    gain: (d) => many((d.items || []).slice(0, 12).map((it) => gain(it))), gift: (d) => many((d.items || []).slice(0, 12).map((it) => gain(it, true))),
    taken: (d) => show("taken", { "สกุลเงิน": d.label || "ซิกเกิ้ล" }, { qty: Number(d.qty) || 0 }),
    announce, hand, panel, pickWarn: (d) => show("pickwarn", { "ข้อความ": C.strip(d.msg).replace(/ไม่สามารถ/g, C.CANT) }), pickClear: () => drop("pickwarn"),
    // ตกปลา
    "fish:toast": (d, r) => kindText(r, d),
    "fish:near": (d) => { $("low").querySelectorAll(".near").forEach((x) => x.remove()); const r = byId.get("spot"); if (!d.near || !r || r.on === false) return; if (r.st !== 1) return show("spot", { "จุด": C.strip(d.name) }); paper({ rule: { ...r, sec: Number(d.fade) > 0 ? Number(d.fade) : r.sec }, vars: { "จุด": C.strip(d.name) }, sub: r.sub, near: true }); },
    // v3.11.0 ชื่อสถานที่ (sixski-warp): หมุดอยู่ซ้าย ชื่อไทยบน อังกฤษล่าง · อยู่เหนือกระดาษจุดตกปลา
    "place:in": (d) => {
      const r = byId.get("place"), th = C.strip(d.th), en = C.strip(d.en); $("low").querySelectorAll(".place").forEach((x) => x.remove()); if (!r || r.on === false || !th) return;
      const v = { "สถานที่": th, "อังกฤษ": en === th ? "" : en }; if (r.st !== 1) return show("place", v);
      const e = el("div", `p spot place t-${r.col}`), i = el("i", "pin"), box = el("div"), s = el("span"); i.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>'; words(s, C.fill(r.text, v)); box.append(s); if (v["อังกฤษ"]) box.append(el("small", "", v["อังกฤษ"]));
      e.append(i, box); $("low").append(e); setTimeout(() => e.remove(), r.sec * 1000);
    },
    "fish:phase": (d) => (d.phase === "bite" ? bite(Math.max(0.5, Number(d.secs) || 3)) : hide("bit")),
    "fish:caught": (d) => { hide("bit"); if (d.first && allow("first")) first(d); else show("item", { "ของ": C.strip(d.label) || "ปลา" }, { qty: 1, img: d.image || "" }); },
    // ล่าสมบัติ
    "tr:toast": (d, r) => kindText(r, d),
    "tr:state": (d) => { hunt = d.hunt && d.hunt.phase === "hunt" ? d.hunt : null; huntEnd = hunt && hunt.left ? Date.now() + hunt.left * 1000 : 0; if (!hunt) tapeDrop("clue"); carry(d.carry); },
    "tr:nav": (d) => { far = d.mode === "off" ? far : d.far; }, "tr:compass": (d) => clue(Number(d.ms) || 0),
    "tr:poison": (d) => poison(Number(d.sec) || 0),
    "tr:got": (d) => (Array.isArray(d.items) && d.items.length ? EV.gain(d) : many((d.list || []).slice(0, 12).map((t) => { const m = /^(.*?)\s*[×x]\s*([\d,]+)$/.exec(C.strip(t)); return gain({ label: m ? m[1] : t, qty: m ? Number(m[2].replace(/,/g, "")) : 1 }); }))),
    // ปรุงยา
    "pot:toast": (d, r) => kindText(r, d),
    // ดันเจียน
    "hud:cleared": (d) => show("boss", { "บอส": C.strip(d.boss) || "บอส", "ดันเจียน": C.strip(d.name) }), "hud:levelup": (d) => show("level", { "เลเวล": d.lv }),
    "hud:picked": (d) => { if (d.n) many([gain({ label: d.label, qty: d.n, img: d.image, money: d.money })]); }, "hud:toast": (d, r) => text({ res: r, text: d.msg, ok: d.ok }),
    "hud:status": (d) => { lastDgn = d; dungeon(d); }, "hud:me": (d) => S.classList.toggle("xp", !!d && !(d.bar && d.bar.on === false)),
    // ฟาร์ม
    "labels:got": (d) => { if (d.bad) text({ res: "Portkey_Farm", text: d.bad, ok: false }); many((d.items || []).slice(0, 12).map((it) => gain(it))); }, "labels:toast": (d, r) => text({ res: r, text: d.msg, ok: d.ok }), "labels:steal": (d) => show("steal", { "ข้อความ": C.strip(d.msg) }),
    // คัดสรรบ้าน · ไมค์ · แข่งไม้กวาด
    "h:queue": queue, "m:toast": mic, "st:count": count, "st:flag": flag, "st:ban": rsBan, "br:lobby": lobby, "br:result": result, "br:ring": ring,
    "br:soon": (d) => show("racesoon", { "คน": d.name, "สนาม": C.strip(d.track) }), "br:record": (d) => show("record", { "คน": d.name, "เวลา": d.time, "สนาม": C.strip(d.track) }),
  };
  on("n:note", (p) => { if (!p || typeof p !== "object") return; if (p.ev) { const f = EV[p.ev]; if (f) f(p.d || (p.ev === "hud:status" ? null : {}), String(p.res || "")); return; } text(p); });
  // ลองดูจากหน้าแอดมิน: ใช้ค่าที่กำลังแก้ แม้ยังไม่บันทึก
  // ตัวอย่างของแต่ละกลุ่มขนาด · hold = ค้างไว้ (ตัวอย่างในหน้าแอดมิน)
  const SAMPLE = {
    ban: () => { announce({ text: "โรงเรียนจะดับไฟเวลา 06:00 น. ในอีก 15 นาที" }); }, low: (sec) => paper({ rule: { ...byId.get("pickwarn"), sec }, text: "เลือกเมล็ดที่จะปลูกก่อน" }),
    list: (sec) => { for (const [n, q] of [["มะเขือเทศ", 3], ["ผงฟลู", 1]]) card({ rule: { ...byId.get("item"), st: 0, col: "gold", sec }, vars: { "ของ": n }, qty: q }); },
    flag: () => flag({ sec: 899, head: "เซิร์ฟจะรีใน", sub: "รีเวลา 06:00 น.", try: 1 }), tape: () => first({ label: "ปลาแซลมอน", tier: "rare" }),
    side: () => result({ try: 1, test: true, finished: true, track: "ทะเลสาบดำ", rings: 12, total: 12, time: "1:24.50", lines: [["ผ่านห่วง 12 ห่วง", 60], ["เข้าเส้นชัย", 40]], payLabel: "100 พ้อยท์", top: [{ n: 1, name: "Draco", time: "1:20.10" }, { n: 2, name: "คุณ", time: "1:24.50", me: true }] }),
    clue: (sec) => tape({ id: "szt", head: "คำใบ้สมบัติ", text: "มองหาต้นไม้ที่ไม่มีเงา", sub: "เหลือเวลาเคอร์ฟิว 12:00", ms: sec * 1000 }, true),
  };
  function trySize(d, hold) {
    const v = C.cleanSize(d.pct); if (!v || !SAMPLE[d.id]) return; const same = hold && trySz && trySz.id === d.id, was = trySz; clearTimeout(tryT); trySz = { id: d.id, pct: v }; sizes(); place();
    if (hold) {
      if (same && d.id !== "side") return;
      bq = []; tq = []; annNext(); tapeNext(); hide("fir"); hide("rac"); flag(null); $("list").replaceChildren(); $("low").replaceChildren();
      SAMPLE[d.id](1e6); clearTimeout(annT); stop("fir"); stop("rac"); return;
    }
    const end = () => { if (!trySz) return; if (trySz.id === "flag") flag(null); if (trySz.id === "side") hide("rac"); tapeDrop("szt"); trySz = null; S.classList.remove("szt"); sizes(); place(); };
    if (was) { const n = trySz; trySz = was; end(); trySz = n; sizes(); place(); }
    S.classList.add("szt"); SAMPLE[d.id](6); tryT = setTimeout(end, 6500);
  }
  on("n:try", (d) => { if (d.size) return trySize(d.size, d.hold); const o = { rule: { ...d.rule, on: true }, vars: d.vars || {}, qty: d.qty }; show(o.rule, o.vars, { qty: o.qty }); });
  on("n:conf", (d) => { if (!d) return; size = d.size || {}; sizes(); place(); setRules(C.merged(d)); off = new Set(Object.keys(d.fx || {}).filter((x) => d.fx[x] === false && !(C.FX.find((f) => f.id === x) || {}).must)); told.clear(); });
  on("n:dark", (d) => S.classList.toggle("dark", !!(d && d.on)));
  on("n:chat", (d) => { if (d && Number.isFinite(Number(d.x)) && Number.isFinite(Number(d.y))) { chat = { x: Number(d.x), y: Number(d.y) }; place(); } });
  on("n:owl", (d) => { owl = !!(d && d.on); place(); });
  on("n:busy", (d) => S.classList.toggle("busy", !!(d && d.on)));
  on("n:state", (d) => { S.classList.toggle("off", !!(d && d.hidden)); down(Number(d && d.down) || 0); });
  // ระบบหนึ่งหยุดทำงาน: เก็บป้ายที่ค้างของระบบนั้น
  const HELD = { Portkey_Treasure: () => { hunt = null; tapeDrop("clue"); carry(null); poison(0); }, Portkey_Dormitory: () => { wasQueued = false; queue({ off: true }); }, "sixski-dungeon": () => { lastDgn = null; dungeon(null); S.classList.remove("xp"); }, Portkey_BroomRace: () => { lobby(null); result(null); }, Portkey_Status: () => { count(null); flag(null); }, Portkey_Bag: () => hand(null), Portkey_Shop: () => panel(null), Portkey_Emote: () => panel(null), Portkey_Fishing: () => { hide("bit"); EV["fish:near"]({}); } };
  on("n:stop", (d) => { const f = d && HELD[d.res]; if (f) f(); });
  window.__notes = { show, text, card, classify: (p) => C.classify(rules, p) };
  send("n:ready");
})();
