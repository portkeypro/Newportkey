// =====================================================================
// Portkey_NPC v1.5.0: หน้า 🎭 แปลงร่าง ในเมนู ADMIN (เฉพาะ Head_Admin)
// v1.6.0 ตั้งค่ากบ: สวิตช์บิน / ท่าโจมตี / เสียงร้อง · 🎨 ของแต่ละตัว: ช่องเสียงร้อง + ปุ่มลองฟัง
// แท็บ: ตัวละคร · สัตว์ · ตั้งค่ากบ · แปลงร่างอยู่ (3 แท็บหลัง = 🐸 กบแปลงร่าง)
// เลือกผู้เล่น · ค้นหา / หมวด · กดตัวละคร = แปลงทันที · คืนร่างเดิม
// =====================================================================
(() => {
  const ID = "morph";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, target = null, cat = "all", q = "";
  let tab = "char", fcat = "wild", open = "", at = 0;   // แท็บ · หมวดสัตว์ · สัตว์ที่กางตั้งค่าอยู่ · เวลาที่ได้ข้อมูล

  const tgt = () => (X && (X.players.find((p) => String(p.id) === String(target)) || X.players.find((p) => p.me))) || null;
  const labelOf = (id) => { const m = X && X.list.find((x) => x.id === id); return m && m.th ? `${m.th}` : id; };
  function items() {
    const s = q.trim().toLowerCase();
    return X.list.filter((m) => (cat === "all" || m.cat === cat) && (!s || m.id.toLowerCase().includes(s) || (m.th || "").toLowerCase().includes(s)));
  }
  function grid() {
    const t = tgt(), list = items();
    if (!list.length) return `<div class="empty">ไม่พบตัวละคร${q ? ` "${esc(q)}"` : ""}</div>`;
    return list.map((m) => `<button class="mp-it${t && t.transmog === m.id ? " on" : ""}" data-mp="set" data-id="${esc(m.id)}" title="${esc(m.id)}">
      <b>${esc(m.th || m.id)}</b>${m.th ? `<small>${esc(m.id)}</small>` : ""}</button>`).join("");
  }

  // ---------------- 🐸 กบแปลงร่าง ----------------
  const F = () => X.frog;
  const live = (a) => a.ok && a.on && a.w > 0;
  const total = () => F().list.filter(live).reduce((t, a) => t + a.w, 0);
  const pct = (a) => (live(a) ? (a.w * 100) / total() : 0);
  const pf = (n) => `${n >= 10 || n === 0 ? n.toFixed(0) : n >= 0.1 ? n.toFixed(1) : n.toFixed(2)}%`;
  const pic = (a) => `<div class="an-pic"><span>${esc(a.em)}</span>${a.img ? `<img class="an-img" src="/${esc(a.img)}" loading="lazy" alt="">` : ""}</div>`;
  const sw = (on, attrs) => `<button class="an-sw${on ? " on" : ""}" ${attrs}><i></i></button>`;
  const bar = (a) => `<i style="width:${Math.min(100, pct(a) * 5)}%"></i><b>${!a.ok ? "ไม่มีในเซิร์ฟ" : a.on ? pf(pct(a)) : "ปิด"}</b>`;
  const field = (a, k, v, ph) => `<input class="in" data-an="${k}" data-id="${esc(a.id)}" data-keep="no" inputmode="decimal" value="${esc(v)}"${ph ? ` placeholder="${esc(ph)}"` : ""}>`;
  const chipText = (c) => { const l = F().list.filter((a) => a.cat === c.k); return `เปิด ${l.filter((a) => a.on).length}/${l.length} · ${pf(l.reduce((t, a) => t + pct(a), 0))}`; };
  const opts = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("");
  function more(a) {
    const colors = [["", "สุ่มตามเกม"], ...a.colors.map(([c, fx]) => [c, `${c}${fx ? " ✨" : ""}`]), ...(a.id === "Kneazle" && a.ok ? F().coats : [])];
    if (a.color && !colors.some(([c]) => c === a.color)) colors.push([a.color, a.color]);
    return `<div class="an-m"><label>สี <select class="in" data-an="color" data-id="${esc(a.id)}">${opts(colors, a.color)}</select></label>
      <label>เพศ <select class="in" data-an="gender" data-id="${esc(a.id)}">${opts([["", "ตามเกม"], ["male", "ผู้"], ["female", "เมีย"]], a.gender)}</select></label>
      <label>ขนาด ${field(a, "size", a.size)} เท่า <span class="mu">(${F().lim.size[0]}-${F().lim.size[1]})</span></label>
      <label class="an-snd">🔊 เสียงร้อง <input class="in" data-an="sounds" data-id="${esc(a.id)}" data-keep="no" value="${esc(a.sounds.join(", "))}" placeholder="ชื่อเสียงของเกม คั่นด้วย , (สูงสุด ${F().lim.sounds})"><button class="btn sm" data-mp="fsnd" data-id="${esc(a.id)}">▶ ลองฟัง</button></label>
      <div class="mu an-note">${a.canFly ? "🕊️ บินได้ · " : ""}${a.attacks ? `👹 ท่าโจมตี ${a.attacks} ท่า · ` : ""}ใส่หลายเสียง = สุ่มร้อง · เว้นว่าง = ไม่ร้อง</div></div>`;
  }
  function animals() {
    const f = F(), L = f.list.filter((a) => a.cat === fcat);
    const cats = f.cats.map((c) => `<span class="mp-cat${fcat === c.k ? " on" : ""}" data-mp="fcat" data-k="${esc(c.k)}">${esc(c.icon)} ${esc(c.label)} <small data-chip="${esc(c.k)}">${chipText(c)}</small></span>`).join("");
    return `<div class="mp-cats">${cats}</div>
      <div class="an-hint mu">น้ำหนักสุ่ม: ยิ่งเลขมากยิ่งออกบ่อย ไม่ต้องรวมให้ได้ 100 <span class="grow"></span><button class="btn sm" data-mp="fall" data-v="1">เปิดทั้งหมวด</button><button class="btn sm" data-mp="fall" data-v="">ปิดทั้งหมวด</button></div>
      <div class="an-hd"><span>สัตว์</span><span>น้ำหนัก</span><span>โอกาสจริง</span><span>วินาที</span><span class="an-b"></span></div>
      ${L.map((a) => `<div class="an-r${a.on && a.ok ? "" : " off"}">${sw(a.on, `data-mp="ftog" data-id="${esc(a.id)}"`)}${pic(a)}
        <div class="an-n"><b>${esc(a.th)}${a.canFly ? ' <span title="บินได้">🕊️</span>' : ""}${a.attacks ? ' <span title="มีท่าโจมตี">👹</span>' : ""}${a.sounds.length ? ' <span title="มีเสียงร้อง">🔊</span>' : ""}</b><small>${esc(a.id)}</small></div>
        ${field(a, "w", a.w)}<div class="an-bar" data-bar="${esc(a.id)}">${bar(a)}</div>${field(a, "sec", a.sec || "", `รวม ${f.sec}`)}
        <div class="an-b"><button class="btn sm" data-mp="fmore" data-id="${esc(a.id)}" title="สี เพศ ขนาด เสียงร้อง">🎨</button><button class="btn sm" data-mp="ftry" data-id="${esc(a.id)}" ${a.ok ? "" : "disabled"}>▶ ลอง</button></div></div>${open === a.id ? more(a) : ""}`).join("")}`;
  }
  const row = (t, s, c) => `<div class="rw"><div class="t"><div class="a">${t}</div><div class="b">${s}</div></div>${c}</div>`;
  const secs = (k, v) => `<span class="an-u"><input class="in" data-an="${k}" data-keep="no" inputmode="decimal" value="${esc(v)}"> วินาที</span>`;
  function settings() {
    const f = F(), n = (v) => v.toLocaleString("en-US"), s = (k) => sw(f[k], `data-mp="fset" data-k="${k}"`);
    return row("เปิดใช้ระบบ", "ปิดแล้วกินกบไม่ได้ และกบไม่หาย", s("on"))
      + row("มีผลกี่วินาที (เวลารวม)", `ใช้กับสัตว์ที่ไม่ได้ตั้งเวลาเอง · ${f.lim.sec[0]} ถึง ${n(f.lim.sec[1])} · มีผลกับการกินครั้งถัดไป`, secs("fsec", f.sec))
      + row("พักก่อนกินซ้ำ", `นับหลังกลับเป็นคน · ใส่ทศนิยมได้ เช่น 0.1 · 0 = กินซ้ำได้ทันที · แก้แล้วมีผลทันที`, secs("fcool", f.cool))
      + row("ให้กลับเป็นคนก่อนเวลาได้", "ผู้เล่นพิมพ์ <code>/human</code>", s("human"))
      + row("เดินช้าแบบสัตว์", "เดินอย่างเดียว วิ่งไม่ได้ จนกว่าจะกลับเป็นคน", s("slow"))
      + row("ห้ามใช้ในดันเจียน", "กินไม่ได้ และกบไม่หาย", s("noDungeon"))
      + `<div class="sec h"><span class="grow">🐾 ท่าทางและเสียงของร่างสัตว์ · แก้แล้วมีผลทันที รวมคนที่เป็นสัตว์อยู่</span></div>`
      + row("🕊️ บินได้", "นกฮูก เหยี่ยว ฟีนิกซ์ ฯลฯ · Space สองครั้ง = บิน · Ctrl ลง · ปิดตอนบิน = ค่อย ๆ ลง", s("fly"))
      + row("👹 ท่าโจมตี", "มอนสเตอร์ (โทรลล์ หมาป่า แมงมุม ฯลฯ) คลิกซ้ายเล่นท่าโจมตีแบบสุ่ม · ดูอย่างเดียว ไม่โดนใคร", s("attack"))
      + row("🔊 เสียงร้องอัตโนมัติ", `ร้องเองเป็นระยะ ใส่ชื่อเสียงของแต่ละตัวที่แท็บสัตว์ › 🎨${f.audio ? "" : " · ⚠️ เซิร์ฟนี้ไม่มี Audio เล่นเสียงไม่ได้"}`, s("sound"))
      + row("ร้องห่างกัน", `สุ่มระหว่างต่ำสุดถึงสูงสุด · ${f.lim.cryMin[0]} ถึง ${f.lim.cryMax[1]} วินาที`, `<span class="an-u"><input class="in" data-an="fcryMin" data-keep="no" inputmode="decimal" value="${esc(f.cryMin)}"> ถึง <input class="in" data-an="fcryMax" data-keep="no" inputmode="decimal" value="${esc(f.cryMax)}"> วินาที</span>`)
      + row("ได้ยินในระยะ", `${f.lim.cryM[0]} ถึง ${f.lim.cryM[1]} เมตร`, `<span class="an-u"><input class="in" data-an="fcryM" data-keep="no" inputmode="decimal" value="${esc(f.cryM)}"> เมตร</span>`)
      + `<div class="sec"><span class="grow">ไอเท็ม: ช็อกโกแลตกบ (<code>${esc(f.item)}</code>) · ใส่ขายได้ที่หน้าร้านค้า</span></div>${SX.links ? SX.links([["shop", "🏪 ไปหน้าร้านค้า"]]) : ""}`;
  }
  const leftOf = (n) => Math.max(0, Math.ceil((n.left - (Date.now() - at)) / 1000));
  function nowList() {
    const L = F().now; if (!L.length) return `<div class="empty">ตอนนี้ไม่มีใครเป็นสัตว์</div>`;
    return L.map((n) => { const a = F().list.find((x) => x.id === n.id); return `<div class="rw">${pic(a)}<div class="t"><div class="a">${esc(n.name)}${SX.sub ? SX.sub(n.sub) : ""}</div><div class="b">เป็น${esc(n.th)} · เหลือ <b data-left="${esc(n.pid)}">${leftOf(n)}</b> วินาที</div></div><button class="btn sm d" data-mp="fback" data-pid="${esc(n.pid)}">↩ คืนร่าง</button></div>`; }).join("");
  }
  // อัปเดตตัวเลขบนหน้าโดยไม่วาดใหม่ (กำลังพิมพ์ในช่องอยู่)
  function patch() {
    for (const el of document.querySelectorAll("[data-bar]")) { const a = F().list.find((x) => x.id === el.dataset.bar); if (a) el.innerHTML = bar(a); }
    for (const el of document.querySelectorAll("[data-chip]")) { const c = F().cats.find((x) => x.k === el.dataset.chip); if (c) el.textContent = chipText(c); }
  }
  setInterval(() => {
    if (!X || !X.frog || tab !== "now") return;
    for (const el of document.querySelectorAll("[data-left]")) { const n = F().now.find((x) => String(x.pid) === el.dataset.left); if (n) el.textContent = leftOf(n); }
  }, 1000);
  document.addEventListener("error", (e) => { if (e.target && e.target.classList && e.target.classList.contains("an-img")) e.target.remove(); }, true);   // ไม่มีรูป = ใช้อีโมจิ
  function change(e) {
    const k = e.target.dataset && e.target.dataset.an; if (!k) return false;
    const v = e.target.value.trim(), id = e.target.dataset.id;
    const bad = (m) => { SX.toast(m, false); e.target.blur(); SX.renderAll(); return true; };
    if (k === "color" || k === "gender") { act("formSet", { id, [k]: v }); e.target.blur(); return true; }
    if (k === "sounds") { act("formSet", { id, sounds: v }); return true; }
    if (k === "sec" && v === "") { act("formSet", { id, sec: 0 }); return true; }
    if (v === "" || !(Number(v) >= 0)) return bad("ใส่เป็นตัวเลข");
    if (["fsec", "fcool", "fcryMin", "fcryMax", "fcryM"].includes(k)) act("frogSet", { [k.slice(1)]: Number(v) }); else act("formSet", { id, [k]: Number(v) });
    return true;
  }
  function frogClick(a, d) {
    if (a === "tab") { tab = d.k; SX.renderAll(); return true; }
    if (a === "fcat") { fcat = d.k; open = ""; SX.renderAll(); return true; }
    if (a === "fmore") { open = open === d.id ? "" : d.id; SX.renderAll(); return true; }
    if (a === "ftog") { const x = F().list.find((y) => y.id === d.id); act("formSet", { id: d.id, on: !x.on }); return true; }
    if (a === "fall") { act("formCat", { cat: fcat, on: !!d.v }); return true; }
    if (a === "ftry") { act("formTry", { id: d.id }); return true; }
    if (a === "fsnd") { const el = document.querySelector(`[data-an="sounds"][data-id="${CSS.escape(d.id)}"]`); act("formSound", { id: d.id, ...(el ? { sounds: el.value } : {}) }); return true; }
    if (a === "fset") { act("frogSet", { [d.k]: !F()[d.k] }); return true; }
    if (a === "fback") { act("formBack", { target: d.pid }); return true; }
    return false;
  }
  const TABS = () => `<div class="mp-cats an-tabs">${[["char", "🎭 ตัวละคร"], ["list", "🐾 สัตว์"], ["set", "⚙️ ตั้งค่ากบ"], ["now", `👥 แปลงร่างอยู่ ${F().now.length}`]].map(([k, l]) => `<span class="mp-cat${tab === k ? " on" : ""}" data-mp="tab" data-k="${k}">${l}</span>`).join("")}</div>`;

  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (X.frog && tab !== "char") {
      const w = [!F().api ? "เซิร์ฟนี้ยังแปลงเป็นสัตว์ไม่ได้ (ArcaneMP รุ่นเก่า ไม่มี setAnimalForm)" : "", !F().bag ? "ไม่พบ Portkey_Bag · ยังไม่มีไอเท็มกบ" : "", !F().on ? "ระบบกบแปลงร่างปิดอยู่" : "", F().api && F().on && !total() ? "ไม่มีสัตว์ที่เปิดอยู่ ผู้เล่นกินกบไม่ได้" : ""]
        .filter(Boolean).map((m) => `<div class="mp-warn">⚠️ ${esc(m)}</div>`).join("");
      return `<div class="mp">${TABS()}${w}${tab === "list" ? animals() : tab === "set" ? settings() : nowList()}</div>`;
    }
    const t = tgt();
    const warn = [!X.api ? "เซิร์ฟนี้ยังแปลงร่างไม่ได้ (ไม่มี setTransmog ของ ArcaneMP)" : "", !X.core ? "ไม่พบ hmp-core · แปลงได้ แต่ไม่ได้บันทึกกับตัวละคร ออกเกมแล้วร่างหาย" : ""]
      .filter(Boolean).map((w) => `<div class="mp-warn">⚠️ ${esc(w)}</div>`).join("");
    const cats = [{ k: "all", label: "ทั้งหมด", icon: "📚", n: X.list.length }, ...X.cats].map((c) => `<span class="mp-cat${cat === c.k ? " on" : ""}" data-mp="cat" data-k="${esc(c.k)}">${esc(c.icon)} ${esc(c.label)} <small>${c.n}</small></span>`).join("");
    return `<div class="mp">${X.frog ? TABS() : ""}${warn}
      <div class="sec h"><span class="grow">🎭 แปลงร่างเป็นตัวละครของเกม · ทุกคนเห็น · ผูกกับตัวละคร ออกเกมแล้วยังอยู่</span></div>
      <div class="mp-who">
        <div class="mp-tg"><span class="mu">แปลง:</span> <b>${t ? esc(t.name) : "-"}</b>${t && t.me ? ' <span class="mu">(ตัวเอง)</span>' : ""}${SX.sub ? SX.sub(t && t.sub) : ""}
          <div class="mu">ร่างตอนนี้: ${t && t.transmog ? esc(labelOf(t.transmog)) : "ร่างเดิม"}</div></div>
        <button class="btn sm" data-mp="pick">👤 เลือกผู้เล่น</button>
        <button class="btn sm d" data-mp="clear" ${t && t.transmog ? "" : "disabled"}>↩ คืนร่างเดิม</button>
      </div>
      <input class="in mp-q" id="mp-q" placeholder="🔍 ค้นหาชื่อ เช่น ฟิก, Ghost, Goblin" value="${esc(q)}" data-keep="no">
      <div class="mp-cats">${cats}</div>
      <div class="mp-grid" id="mp-grid">${grid()}</div>
      <div class="sec"><span class="grow">ชื่อที่เจอในเกมเพิ่มเอง ${X.found} ตัว (จาก NPC รอบตัวผู้เล่น) · เช็กได้ด้วยแชต <code>/morphcheck</code> · v${esc(X.version)}</span><button class="btn sm" data-mp="rescan">↻</button></div></div>`;
  }
  function pick() {
    SX.pickList("เลือกผู้เล่นที่จะแปลงร่าง", X.players.map((p) => [String(p.id), `${p.name}${p.me ? " (ตัวเอง)" : ""}`, `${p.sub ? `${p.sub} · ` : ""}${p.transmog ? `ตอนนี้: ${labelOf(p.transmog)}` : "ร่างเดิม"}`]),
      String((tgt() || {}).id), (v) => { target = v; SX.renderAll(); });
  }
  function click(e) {
    const el = e.target.closest("[data-mp]"); if (!el || el.disabled) return !!e.target.closest(".mp");
    const d = el.dataset, a = d.mp, t = tgt();
    if (frogClick(a, d)) return true;
    if (a === "cat") { cat = d.k; SX.renderAll(); return true; }
    if (a === "pick") { pick(); return true; }
    if (a === "rescan") { act("rescan", {}); return true; }
    if (!t) { SX.toast("ไม่พบผู้เล่น", false); return true; }
    if (a === "set") { act("set", { target: t.id, id: d.id }); return true; }
    if (a === "clear") { act("clear", { target: t.id }); return true; }
    return true;
  }
  function input(e) {
    if (e.target.id !== "mp-q") return false;
    q = e.target.value;
    const g = document.getElementById("mp-grid"); if (g) g.innerHTML = grid();
    return true;
  }
  SX.registerPage(ID, { render, click, input, change, data(d) { X = d; at = Date.now(); if (target != null && !X.players.some((p) => String(p.id) === String(target))) target = null;
    const el = document.activeElement;
    if (d && d.frog && tab === "list" && el && el.tagName === "INPUT" && el.dataset.an) { patch(); return false; }   // กำลังพิมพ์อยู่ อย่าวาดทับ
    return true; } });
})();
