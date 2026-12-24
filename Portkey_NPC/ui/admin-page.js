// =====================================================================
// Portkey_NPC v1.0.0: หน้า 🧑‍🎓 คนในเกม ในเมนู ADMIN (sixski-admin v1.9.0+)
// สวิตช์ทั้งเซิร์ฟ · กลุ่มคน · พื้นที่หลัก (สวิตช์ + %) · 📍 พื้นที่ย่อย ตรงที่ยืน
// =====================================================================
(() => {
  const ID = "npc";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null;

  const slider = (attr, d, dis) => `<input class="np-rng" type="range" min="0" max="100" step="5" value="${Number(d) || 0}" ${attr} ${dis ? "disabled" : ""}><b class="np-pc">${Number(d) || 0}%</b>`;
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const off = !X.on;
    const groups = X.groups.map((g) => `<span class="np-chip${g.on ? " on" : ""}" data-np="group" data-k="${esc(g.k)}" data-on="${g.on ? 0 : 1}">${g.on ? "✓" : "✕"} ${esc(g.label)}</span>`).join("");
    const areas = X.areas.map((a) => SX.row(`data-np-row="${esc(a.k)}"${a.on ? "" : ' data-off="1"'}`, `<span class="ic">${esc(a.icon)}</span>`, esc(a.label),
      `พื้นที่หลัก${a.on ? "" : " · ปิดอยู่"}${a.here ? ` · มีผู้เล่นอยู่ ${a.here} คน` : ""}${X.myArea === a.k && !X.myZone ? " · คุณอยู่ที่นี่" : ""}`,
      `${slider(`data-np-area="${esc(a.k)}"`, a.d, !a.on)}${SX.sw(a.on, `data-np="area" data-k="${esc(a.k)}" data-on="${a.on ? 0 : 1}"`)}`, false)).join("");
    const zones = X.zones.map((z) => SX.row(`data-np-row="${esc(z.id)}"${z.on ? "" : ' data-off="1"'}`, `<span class="ic">📍</span>`, esc(z.name),
      `พื้นที่ย่อย รัศมี ${z.r} ม.${z.here ? ` · มีผู้เล่นอยู่ ${z.here} คน` : ""}${X.myZone === z.id ? " · คุณอยู่ในเขตนี้" : z.dist != null ? ` · ห่าง ${z.dist} ม.` : ""}`,
      `${slider(`data-np-zone="${esc(z.id)}"`, z.d, !z.on)}${SX.sw(z.on, `data-np="zone" data-id="${esc(z.id)}" data-on="${z.on ? 0 : 1}"`)}
       <button class="btn sm" data-np="edit" data-id="${esc(z.id)}">✎</button><button class="btn sm" data-np="goto" data-id="${esc(z.id)}">📍</button><button class="btn sm d" data-np="del" data-id="${esc(z.id)}">🗑</button>`, false)).join("");
    return `<div class="np">
      <div class="sec h"><span class="grow">🧑‍🎓 คนในเกม (นักเรียน ชาวบ้าน เดินตามตารางของเกม)</span><span class="mu" style="font-weight:500">เปิดทั้งเซิร์ฟ</span>${SX.sw(X.on, `data-np="master" data-on="${X.on ? 0 : 1}"`)}</div>
      ${off ? `<div class="np-warn">⏸ ปิดทั้งเซิร์ฟอยู่ · ไม่มีใครเห็นคนในเกม (ค่าด้านล่างเก็บไว้)</div>` : ""}
      <div class="np-tip">คนเหล่านี้เกิดในเกมของผู้เล่นแต่ละคนแยกกัน ยืนข้างกันอาจเห็นคนละคน · กดเปลี่ยนแล้วมีผลทุกคนทันที<br>
        % ลดได้แค่ฝูงคนทั่วไป คนมีชื่อ (ศาสตราจารย์ ผี นักเรียนมีชื่อ) ไม่ลดตาม % ถ้าอยากให้หายให้ปิดที่กลุ่มคน · ผู้เล่นเช็กได้ด้วยแชต <code>/npccheck</code></div>
      <div class="sec h">👥 กลุ่มคน · กดเพื่อเปิด/ปิด</div>
      <div class="np-chips">${groups}</div>
      <div class="sec h"><span class="grow">🗺️ พื้นที่ · เปิดเฉพาะที่ ปรับความหนาแน่นได้ (ที่ที่ไม่ได้ตั้ง = ไม่มีคน)</span></div>
      ${areas}
      <div class="sec h"><span class="grow">📍 พื้นที่ย่อย · ตั้งค่าแยก ชนะพื้นที่หลัก</span><span class="np-add" data-np="add">＋ พื้นที่ย่อย ตรงที่ฉันยืน (รัศมี 30 ม.)</span></div>
      ${zones || `<div class="empty">ยังไม่มีพื้นที่ย่อย</div>`}
      <div class="sec">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "คนในเกม" · v${esc(X.version)}</div></div>`;
  }
  function askNum(title, cur, unit, lo, hi, fn) { SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" }); }
  function edit(z) {
    SX.openSheet(`<h4>📍 แก้พื้นที่ย่อย</h4>
      <div class="op" data-pick="name"><div>ชื่อ<small style="display:block;color:var(--t8d8d94, #8d8d94)">${esc(z.name)}</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="r"><div>รัศมี<small style="display:block;color:var(--t8d8d94, #8d8d94)">${z.r} ม.</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="here"><div>📍 ย้ายกลางเขตมาตรงที่ฉันยืน</div></div>
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อพื้นที่ย่อย", "ไม่เกิน 30 ตัว", z.name, (t) => { if (!t.trim()) return false; act("zoneSet", { id: z.id, name: t.trim() }); }, { value: z.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "r") { askNum("รัศมี", z.r, "ม.", 3, 500, (n) => act("zoneSet", { id: z.id, r: n })); return false; }
      if (v === "here") { act("zoneSet", { id: z.id, here: true }); return; }
      return false;
    });
  }
  function click(e) {
    const el = e.target.closest("[data-np]"); if (!el || el.disabled) return !!e.target.closest(".np");
    const d = el.dataset, a = d.np, on = d.on === "1";
    if (a === "master") { act("master", { on }); return true; }
    if (a === "group") { act("group", { k: d.k, on }); return true; }
    if (a === "area") { act("area", { k: d.k, on }); return true; }
    if (a === "zone") { act("zoneSet", { id: d.id, on }); return true; }
    if (a === "add") { act("zoneAdd", {}); return true; }
    if (a === "edit") { const z = X.zones.find((x) => x.id === d.id); if (z) edit({ ...z }); return true; }
    if (a === "goto") { act("zoneGoto", { id: d.id }); return true; }
    if (a === "del") { const z = X.zones.find((x) => x.id === d.id); SX.askText("ลบพื้นที่ย่อย", `ลบ "${z ? z.name : ""}"? ตรงนั้นจะใช้ค่าของพื้นที่หลักแทน`, null, () => act("zoneDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    return true;
  }
  // ลากแถบ = เลขเปลี่ยนตาม · ปล่อย = บันทึก
  function input(e) {
    const t = e.target; if (!t.classList || !t.classList.contains("np-rng")) return false;
    const b = t.nextElementSibling; if (b) b.textContent = `${t.value}%`;
    return true;
  }
  function change(e) {
    const t = e.target; if (!t.classList || !t.classList.contains("np-rng")) return false;
    if (t.dataset.npArea) act("area", { k: t.dataset.npArea, d: Number(t.value) });
    else if (t.dataset.npZone) act("zoneSet", { id: t.dataset.npZone, d: Number(t.value) });
    return true;
  }
  SX.registerPage(ID, { render, click, input, change, data(d) { X = d; return true; } });
})();
