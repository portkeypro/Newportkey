// =====================================================================
// Portkey_NPC v1.1.0: หน้า 🎭 แปลงร่าง ในเมนู ADMIN (เฉพาะ Head_Admin)
// เลือกผู้เล่น · ค้นหา / หมวด · กดตัวละคร = แปลงทันที · คืนร่างเดิม
// =====================================================================
(() => {
  const ID = "morph";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, target = null, cat = "all", q = "";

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
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const t = tgt();
    const warn = [!X.api ? "เซิร์ฟนี้ยังแปลงร่างไม่ได้ (ไม่มี setTransmog ของ ArcaneMP)" : "", !X.core ? "ไม่พบ hmp-core · แปลงได้ แต่ไม่ได้บันทึกกับตัวละคร ออกเกมแล้วร่างหาย" : ""]
      .filter(Boolean).map((w) => `<div class="mp-warn">⚠️ ${esc(w)}</div>`).join("");
    const cats = [{ k: "all", label: "ทั้งหมด", icon: "📚", n: X.list.length }, ...X.cats].map((c) => `<span class="mp-cat${cat === c.k ? " on" : ""}" data-mp="cat" data-k="${esc(c.k)}">${esc(c.icon)} ${esc(c.label)} <small>${c.n}</small></span>`).join("");
    return `<div class="mp">${warn}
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
  SX.registerPage(ID, { render, click, input, data(d) { X = d; if (target != null && !X.players.some((p) => String(p.id) === String(target))) target = null; return true; } });
})();
