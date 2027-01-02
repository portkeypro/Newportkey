// =====================================================================
// Portkey_NPC v1.10.0: หน้า แปลงร่าง ในเมนู ADMIN (เฉพาะ Head_Admin)
// หน้าเดียว: เลือกคน · พิมพ์ชื่อหรือกดหมวด · กดชื่อ = แปลงทันที · กดดาว = เก็บไว้ในใช้บ่อย
// หน้าย่อย: คนที่แปลงอยู่ · ตั้งค่ากบ (ตั้งค่ารวม / สัตว์ที่สุ่มได้)
// =====================================================================
(() => {
  const ID = "morph";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX, fm = () => SX.form;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, target = null, cat = "fav", q = "", view = "", beast = "wild";
  let fcat = "wild", open = "", at = 0;   // หมวดสัตว์ในตั้งค่ากบ · สัตว์ที่กางตั้งค่าอยู่ · เวลาที่ได้ข้อมูล
  const CATS = [["fav", "ใช้บ่อย"], ["prof", "ครู"], ["student", "นักเรียน"], ["town", "ชาวบ้าน"], ["ghost", "ผี"], ["creature", "เอลฟ์ ก็อบลิน"], ["animal", "สัตว์"], ["extra", "ตัวประกอบ"], ["other", "อื่นๆ"]];
  const SIDE = { StudentMale: "นักเรียนชาย", StudentFemale: "นักเรียนหญิง", YoungStudentMale: "นักเรียนชาย ตัวเล็ก", YoungStudentFemale: "นักเรียนหญิง ตัวเล็ก", TownspersonMale: "ชาวบ้านชาย", TownspersonFemale: "ชาวบ้านหญิง",
    WorkerMale: "คนงานชาย", WorkerFemale: "คนงานหญิง", YoungChildMale: "เด็กชาย", YoungChildFemale: "เด็กหญิง", GhostMale: "ผีชาย", GhostFemale: "ผีหญิง", HouseElfMale: "เอลฟ์ชาย", HouseElfFemale: "เอลฟ์หญิง",
    GoblinMale: "ก็อบลินชาย", GoblinFemale: "ก็อบลินหญิง", CentaurMale: "เซนทอร์ชาย", CentaurFemale: "เซนทอร์หญิง", Centaur: "เซนทอร์", HouseElf: "เอลฟ์", Goblin: "ก็อบลิน" };
  const spaced = (s) => s.replace(/_/g, " ").replace(/([a-z])([A-Z0-9])/g, "$1 $2");

  // ---------------- รายชื่อ ----------------
  const F = () => X.frog;
  /** ตัวประกอบของเกม เช่น T3GhostMale4 → ["T3GhostMale", "4"] */
  const crowd = (id) => { const m = /^(T\d[A-Za-z]+?)(\d+)$/.exec(id); return m ? [m[1], m[2]] : null; };
  const crowdName = (k) => { const t = k.slice(2), n = SIDE[t]; return n ? (k[1] === "3" ? n : `${n} แบบ ${k[1]}`) : spaced(k); };
  const charName = (id, th) => { const g = crowd(id); return th || (g ? `${crowdName(g[0])} ${g[1]}` : spaced(id)); };
  const beasts = () => (X.frog ? [...(F().gnome ? [{ ...F().gnome, cat: "wild", ok: true }] : []), ...(F().api ? F().list.filter((a) => a.ok) : [])] : []);
  /** ทุกตัวที่แปลงได้ในรูปเดียวกัน · สัตว์มี a: นำหน้า */
  function every() {
    return [...X.list.map((m) => ({ k: m.id, n: charName(m.id, m.th), s: `${m.id} ${m.th || ""}`, cat: crowd(m.id) ? "extra" : m.cat })),
      ...beasts().map((a) => ({ k: `a:${a.id}`, n: a.th, s: `${a.id} ${a.th}`, cat: "animal", sub: a.cat, img: a.img, em: a.em }))];
  }
  const tgt = () => (X && (X.players.find((p) => String(p.id) === String(target)) || X.players.find((p) => p.me))) || null;
  const nowKey = (p) => (!p ? "" : p.form ? `a:${p.form.id}` : p.transmog || "");
  const nowName = (p) => (!p ? "-" : p.form ? p.form.th : p.transmog ? charName(p.transmog, (X.list.find((m) => m.id === p.transmog) || {}).th) : "ร่างเดิม");

  const pic = (a) => `<span class="nmo-pic"><span>${esc(a.em)}</span>${a.img ? `<img class="nmo-img" src="/${esc(a.img)}" loading="lazy" alt="">` : ""}</span>`;
  function cards(list) {
    const on = nowKey(tgt()), fav = new Set(X.fav);
    return `<div class="nmo-g">${list.map((m) => `<div class="nmo-it${m.k === on ? " on" : ""}"><button data-mp="set" data-id="${esc(m.k)}">${m.em ? pic(m) : ""}<span>${esc(m.n)}</span></button><button class="st${fav.has(m.k) ? " y" : ""}" data-mp="fav" data-id="${esc(m.k)}" aria-label="ใช้บ่อย">${fav.has(m.k) ? "★" : "☆"}</button></div>`).join("")}</div>`;
  }
  function extras(list) {
    const on = nowKey(tgt()), g = new Map();
    for (const m of list) { const [k, n] = crowd(m.k); if (!g.has(k)) g.set(k, []); g.get(k).push([n, m.k]); }
    return [...g].map(([k, l]) => `<div class="nmo-x"><b>${esc(crowdName(k))}</b>${fm().btns(l.sort((a, b) => a[0] - b[0]).map(([n, id]) => [`data-mp="set" data-id="${esc(id)}"`, n, id === on]))}</div>`).join("");
  }
  function grid() {
    const s = q.trim().toLowerCase(), all = every();
    if (s) {
      const hit = all.filter((m) => m.s.toLowerCase().includes(s) || m.n.toLowerCase().includes(s));
      return hit.length ? cards(hit.slice(0, 60)) + (hit.length > 60 ? `<p class="nmo-n">ยังมีอีก ${hit.length - 60} ตัว พิมพ์เพิ่มเพื่อให้แคบลง</p>` : "") : `<div class="empty">ไม่พบ "${esc(q.trim())}"</div>`;
    }
    if (cat === "fav") {
      const by = new Map(all.map((m) => [m.k, m])), l = X.fav.map((k) => by.get(k)).filter(Boolean);
      return l.length ? cards(l) : `<div class="empty">ยังไม่มี · กดดาวที่ตัวไหนก็ได้เพื่อเก็บไว้ที่นี่</div>`;
    }
    const l = all.filter((m) => m.cat === cat);
    if (cat === "extra") return extras(l);
    if (cat !== "animal") return l.length ? cards(l) : `<div class="empty">ยังไม่มี</div>`;
    const a = l.filter((m) => m.sub === beast);
    return `<div class="nmo-c">${fm().btns(F().cats.map((c) => [`data-mp="beast" data-k="${esc(c.k)}"`, esc(c.label), c.k === beast]))}</div>${a.length ? cards(a) : `<div class="empty">เซิร์ฟนี้ยังแปลงเป็นสัตว์ไม่ได้</div>`}`;
  }
  const changed = () => X.players.filter((p) => p.form || p.transmog);
  const warnBox = (l) => l.filter(Boolean).map((w) => `<div class="nmo-w">${esc(w)}</div>`).join("");

  function main() {
    const t = tgt(), cur = nowKey(t), all = every();
    return `${warnBox([!X.api ? "เซิร์ฟนี้ยังแปลงร่างไม่ได้ (ไม่มี setTransmog ของ ArcaneMP)" : "", !X.core ? "ไม่พบ hmp-core · แปลงได้ แต่ออกเกมแล้วร่างหาย" : ""])}
      <div class="nmo-h"><div>แปลงให้<b>${t ? esc(t.name) : "-"}</b>${SX.sub && t ? SX.sub(t.sub) : ""}</div><div>ตอนนี้เป็น<b>${esc(nowName(t))}</b></div>${fm().btns([['data-mp="pick"', "เปลี่ยนคน"], ['data-mp="clear"', "คืนร่างเดิม", false, !cur]])}</div>
      <div class="nmo-r"><input class="in" id="mp-q" placeholder="พิมพ์ชื่อที่อยากเป็น เช่น ฟิก ผี นกฮูก" value="${esc(q)}" data-keep="no" autocomplete="off">${fm().btns([['data-mp="view" data-k="now"', `คนที่แปลงอยู่ ${changed().length}`], ...(X.frog ? [['data-mp="view" data-k="set"', "ตั้งค่ากบ"]] : [])])}</div>
      <div class="nmo-c">${fm().btns(CATS.filter(([k]) => k === "fav" || all.some((m) => m.cat === k)).map(([k, l]) => [`data-mp="cat" data-k="${k}"`, l, !q.trim() && cat === k]))}</div>
      <div id="mp-grid">${grid()}</div>
      <p class="nmo-n">กดชื่อ = แปลงทันที · กดดาว = เก็บไว้ในใช้บ่อย${cat === "animal" && !q.trim() ? " · ร่างสัตว์อยู่จนกว่าจะคืนร่างหรือออกเกม" : ""}</p>`;
  }

  // ---------------- คนที่แปลงอยู่ ----------------
  const leftOf = (p) => { const n = F() && F().now.find((x) => String(x.pid) === String(p.id)); return n && n.left ? Math.max(0, Math.ceil((n.left - (Date.now() - at)) / 1000)) : 0; };
  function whyOf(p) {
    const n = p.form && F() && F().now.find((x) => String(x.pid) === String(p.id)), by = n ? n.by : p.by, l = leftOf(p);
    return `${{ self: "แปลงตัวเอง", admin: "แอดมินแปลงให้", frog: "กินช็อกโกแลตกบ" }[by] || "แปลงไว้ตั้งแต่ครั้งก่อน"}${l ? ` เหลือ <b data-left="${esc(p.id)}">${l}</b> วินาที` : ""}`;
  }
  const two = (a, b) => `<span class="nmo-two">${a}<small>${b}</small></span>`;
  function nowList() {
    const L = changed(); if (!L.length) return `<div class="empty">ตอนนี้ทุกคนเป็นร่างเดิม</div>`;
    return `<div class="adm-fm">${L.map((p) => `<div class="adm-fm-r w">${two(esc(p.name), `${esc(nowName(p))} · ${whyOf(p)}`)}${fm().btns([[`data-mp="clear" data-pid="${esc(p.id)}"`, "คืนร่างเดิม"]])}</div>`).join("")}</div>`;
  }

  // ---------------- ตั้งค่ากบ ----------------
  const live = (a) => a.ok && a.on && a.w > 0;
  const total = () => F().list.filter(live).reduce((t, a) => t + a.w, 0);
  const pct = (a) => (live(a) ? (a.w * 100) / total() : 0);
  const pf = (n) => `${n >= 10 || n === 0 ? n.toFixed(0) : n >= 0.1 ? n.toFixed(1) : n.toFixed(2)}%`;
  const bar = (a) => (!a.ok ? "ไม่มีในเซิร์ฟ" : a.on ? pf(pct(a)) : "ปิด");
  const field = (a, k, v, ph) => `<input class="in" data-an="${k}" data-id="${esc(a.id)}" data-keep="no" inputmode="decimal" autocomplete="off" value="${esc(v)}"${ph ? ` placeholder="${esc(ph)}"` : ""}>`;
  const opts = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("");
  function more(a) {
    const colors = [["", "สุ่มตามเกม"], ...a.colors.map(([c]) => [c, c]), ...(a.id === "Kneazle" && a.ok ? F().coats : [])];
    if (a.color && !colors.some(([c]) => c === a.color)) colors.push([a.color, a.color]);
    return `<div class="nmo-m"><label>สี <select class="in" data-an="color" data-id="${esc(a.id)}">${opts(colors, a.color)}</select></label>
      <label>เพศ <select class="in" data-an="gender" data-id="${esc(a.id)}">${opts([["", "ตามเกม"], ["male", "ผู้"], ["female", "เมีย"]], a.gender)}</select></label>
      <label>ขนาด ${field(a, "size", a.size)} เท่า</label>
      <label class="wide">เสียงร้อง <input class="in" data-an="sounds" data-id="${esc(a.id)}" data-keep="no" value="${esc(a.sounds.join(", "))}" placeholder="ชื่อเสียงของเกม คั่นด้วย , สูงสุด ${F().lim.sounds} เสียง">${fm().btns([[`data-mp="fsnd" data-id="${esc(a.id)}"`, "ลองฟัง"]])}</label>
      ${a.canFly || a.attacks ? `<p class="nmo-n">${[a.canFly ? "บินได้" : "", a.attacks ? `มีท่าโจมตี ${a.attacks} ท่า` : ""].filter(Boolean).join(" · ")}</p>` : ""}</div>`;
  }
  const chipText = (c) => { const l = F().list.filter((a) => a.cat === c.k); return `${esc(c.label)} ${l.filter((a) => a.on).length}/${l.length}`; };
  function animals() {
    const L = F().list.filter((a) => a.cat === fcat);
    return `<div class="nmo-c sp">${fm().btns(F().cats.map((c) => [`data-mp="fcat" data-k="${esc(c.k)}"`, chipText(c), fcat === c.k]))}${fm().btns([['data-mp="fall" data-v="1"', "เปิดทั้งหมวด"], ['data-mp="fall" data-v=""', "ปิดทั้งหมวด"]])}</div>
      <div class="nmo-t h"><span></span><span></span><span>สัตว์</span><span class="c">น้ำหนัก</span><span class="c">โอกาส</span><span class="c">วินาที</span><span></span></div>
      ${L.map((a) => `<div class="nmo-t">${SX.sw(a.on, `data-mp="ftog" data-id="${esc(a.id)}" aria-label="เปิด ${esc(a.th)}"`)}${pic(a)}<b>${esc(a.th)}</b>${field(a, "w", a.w)}<span class="c" data-bar="${esc(a.id)}">${bar(a)}</span>${field(a, "sec", a.sec || "", `รวม ${F().sec}`)}${fm().btns([[`data-mp="fmore" data-id="${esc(a.id)}"`, "ตั้งค่า", open === a.id], [`data-mp="ftry" data-id="${esc(a.id)}"`, "ลอง", false, !a.ok]])}</div>${open === a.id ? more(a) : ""}`).join("")}
      <p class="nmo-n">น้ำหนักยิ่งมากยิ่งออกบ่อย ไม่ต้องรวมให้ได้ 100</p>`;
  }
  function settings() {
    const f = F(), { h, row, num, tog, btns } = fm(), s = (k, label) => tog(label, `data-mp="fset" data-k="${k}"`, f[k]), n = (k, label, v, unit) => num(label, `data-an="${k}"`, v, unit);
    return `<div class="adm-fm">${h("กบแปลงร่าง")}${s("on", "เปิดใช้")}${n("fsec", "มีผล", f.sec, "วินาที")}${n("fcool", "พักก่อนกินซ้ำ", f.cool, "วินาที")}${s("human", "กลับเป็นคนก่อนเวลาได้ (/human)")}${s("slow", "เดินช้าแบบสัตว์")}${s("noDungeon", "ห้ามใช้ในดันเจียน")}
      ${h("ท่าทางและเสียง")}${s("fly", "บินได้")}${s("attack", "มอนสเตอร์มีท่าโจมตี")}${s("sound", "ร้องเองเป็นระยะ")}${n("fcryM", "ได้ยินในระยะ", f.cryM, "เมตร")}
      ${row("ร้องห่างกัน", `<span class="adm-fm-v"><input class="in" data-an="fcryMin" data-keep="no" inputmode="decimal" value="${esc(f.cryMin)}"> ถึง <input class="in" data-an="fcryMax" data-keep="no" inputmode="decimal" value="${esc(f.cryMax)}"> วินาที</span>`, true)}
      ${SX.sees && SX.sees("shop") ? row("ไอเท็มช็อกโกแลตกบ", btns([['data-nav-go="shop"', "ไปหน้าร้านค้า"]]), true) : ""}</div>`;
  }
  const backBar = (t, right) => `<div class="nmo-b">${fm().btns([['data-mp="view" data-k=""', "‹ กลับไปแปลงร่าง"]])}<b>${t}</b>${right || ""}</div>`;
  function frogWarn() {
    const f = F();
    return warnBox([!f.api ? "เซิร์ฟนี้ยังแปลงเป็นสัตว์ไม่ได้ (ArcaneMP รุ่นเก่า)" : "", !f.bag ? "ไม่พบ Portkey_Bag · ยังไม่มีไอเท็มกบ" : "", !f.on ? "ระบบกบแปลงร่างปิดอยู่" : "", f.api && f.on && !total() ? "ไม่มีสัตว์ที่เปิดอยู่ ผู้เล่นกินกบไม่ได้" : "", f.sound && !f.audio ? "เซิร์ฟนี้เล่นเสียงร้องไม่ได้" : ""]);
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (!X.frog && view !== "now") view = "";
    if (view === "now") return `<div class="nmo">${backBar(`คนที่แปลงอยู่ ${changed().length}`)}${nowList()}</div>`;
    if (view) return `<div class="nmo">${backBar("ตั้งค่ากบ", fm().btns([['data-mp="view" data-k="set"', "ตั้งค่ารวม", view === "set"], ['data-mp="view" data-k="list"', "สัตว์ที่สุ่มได้", view === "list"]]))}${frogWarn()}${view === "list" ? animals() : settings()}</div>`;
    return `<div class="nmo">${main()}</div>`;
  }

  // ---------------- กด / พิมพ์ ----------------
  function pick() {
    SX.pickList("แปลงให้ใคร", X.players.map((p) => [String(p.id), `${p.name}${p.me ? " (ตัวเอง)" : ""}`, [p.sub, nowName(p)].filter(Boolean).join(" · ")]), String((tgt() || {}).id), (v) => { target = v; SX.renderAll(); });
  }
  function click(e) {
    const el = e.target.closest("[data-mp]"); if (!el) return !e.target.closest("[data-nav-go]") && !!e.target.closest(".nmo");
    if (el.disabled) return true;
    const d = el.dataset, a = d.mp, t = tgt(), again = () => { SX.renderAll(); return true; };
    if (a === "view") { view = d.k; open = ""; return again(); }
    if (a === "cat") { cat = d.k; q = ""; return again(); }
    if (a === "beast") { beast = d.k; return again(); }
    if (a === "pick") { pick(); return true; }
    if (a === "fav") { act("fav", { id: d.id }); return true; }
    if (a === "fcat") { fcat = d.k; open = ""; return again(); }
    if (a === "fmore") { open = open === d.id ? "" : d.id; return again(); }
    if (a === "ftog") { act("formSet", { id: d.id, on: !F().list.find((y) => y.id === d.id).on }); return true; }
    if (a === "fall") { act("formCat", { cat: fcat, on: !!d.v }); return true; }
    if (a === "ftry") { act("formTry", { id: d.id }); return true; }
    if (a === "fsnd") { const s = document.querySelector(`[data-an="sounds"][data-id="${CSS.escape(d.id)}"]`); act("formSound", { id: d.id, ...(s ? { sounds: s.value } : {}) }); return true; }
    if (a === "fset") { act("frogSet", { [d.k]: !F()[d.k] }); return true; }
    if (a === "clear" && d.pid) { act("clear", { target: d.pid }); return true; }
    if (!t) { SX.toast("ไม่พบผู้เล่น", false); return true; }
    if (a === "clear") act("clear", { target: t.id });
    if (a === "set") { if (d.id.startsWith("a:")) act("animal", { target: t.id, id: d.id.slice(2) }); else act("set", { target: t.id, id: d.id }); }
    return true;
  }
  function input(e) {
    if (e.target.id !== "mp-q") return false;
    q = e.target.value;
    const g = document.getElementById("mp-grid"); if (g) g.innerHTML = grid();
    for (const b of document.querySelectorAll('[data-mp="cat"]')) b.classList.toggle("on", !q.trim() && b.dataset.k === cat);
    return true;
  }
  function change(e) {
    const k = e.target.dataset && e.target.dataset.an; if (!k) return false;
    const v = e.target.value.trim(), id = e.target.dataset.id;
    if (k === "color" || k === "gender") { act("formSet", { id, [k]: v }); e.target.blur(); return true; }
    if (k === "sounds") { act("formSet", { id, sounds: v }); return true; }
    if (k === "sec" && v === "") { act("formSet", { id, sec: 0 }); return true; }
    if (v === "" || !(Number(v) >= 0)) { SX.toast("ใส่เป็นตัวเลข", false); e.target.blur(); SX.renderAll(); return true; }
    if (["fsec", "fcool", "fcryMin", "fcryMax", "fcryM"].includes(k)) act("frogSet", { [k.slice(1)]: Number(v) }); else act("formSet", { id, [k]: Number(v) });
    return true;
  }
  setInterval(() => {
    if (!X || view !== "now") return;
    for (const el of document.querySelectorAll(".nmo [data-left]")) { const p = X.players.find((x) => String(x.id) === el.dataset.left); if (p) el.textContent = leftOf(p); }
  }, 1000);
  document.addEventListener("error", (e) => { if (e.target && e.target.classList && e.target.classList.contains("nmo-img")) e.target.remove(); }, true);   // ไม่มีรูป = ใช้อีโมจิ
  // อัปเดตตัวเลขโดยไม่วาดใหม่ (กำลังพิมพ์ในช่องอยู่)
  function patch() {
    for (const el of document.querySelectorAll("[data-bar]")) { const a = F().list.find((x) => x.id === el.dataset.bar); if (a) el.textContent = bar(a); }
    for (const el of document.querySelectorAll('[data-mp="fcat"]')) { const c = F().cats.find((x) => x.k === el.dataset.k); if (c) el.innerHTML = chipText(c); }
  }
  SX.registerPage(ID, { render, click, input, change, data(d) {
    X = d; at = Date.now(); if (!d) return true;
    if (target != null && !X.players.some((p) => String(p.id) === String(target))) target = null;
    const el = document.activeElement;
    if (el && el.tagName === "INPUT" && view === "list" && el.dataset.an) { patch(); return false; }
    if (el && el.id === "mp-q" && !view) { const g = document.getElementById("mp-grid"); if (g) g.innerHTML = grid(); return false; }   // กำลังพิมพ์ชื่ออยู่ อย่าวาดทับ
    return true;
  } });
})();
