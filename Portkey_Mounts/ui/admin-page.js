// =====================================================================
// Portkey_Mounts v1.0.0: หน้า 🐎 พาหนะ ในเมนู ADMIN (sixski-admin v1.9.0+)
// 📍 เขตห้ามขี่ (สร้างตรงที่ยืน + รัศมี) · รายการไอเทมพาหนะในกระเป๋า
// =====================================================================
(() => {
  const ID = "mounts";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null;

  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const warn = X.bag ? "" : `<div class="mt-warn">⚠️ ไม่พบ Portkey_Bag · ไอเทมพาหนะใช้ไม่ได้จนกว่าจะเปิด</div>`;
    const zones = X.zones.map((z) => SX.row("", `<span class="ic">🚫</span>`, esc(z.name),
      `รัศมี ${z.r} ม.${z.here ? ` · มีคนอยู่ในเขต ${z.here} คน` : ""}${z.d != null ? (z.d === 0 ? " · คุณอยู่ในเขตนี้" : ` · ห่าง ${z.d} ม.`) : ""}`,
      `<button class="btn sm" data-mt="edit" data-id="${esc(z.id)}">✎</button><button class="btn sm" data-mt="goto" data-id="${esc(z.id)}">📍</button><button class="btn sm d" data-mt="del" data-id="${esc(z.id)}">🗑</button>`, false)).join("");
    const items = X.items.map((it) => SX.row("", `<span class="ic">${esc(it.icon)}</span>`, esc(it.label), `ขี่ ${esc(it.game)}`, "", false)).join("");
    return `<div class="mt">${warn}
      <div class="sec h">🚫 เขตห้ามขี่พาหนะ</div>
      <div class="mt-tip">ผู้เล่นที่เดินหรือบินเข้าเขตจะลงจากพาหนะเอง และขี่ใหม่ไม่ได้จนกว่าจะออกจากเขต<br>ผู้เล่นเช็กได้ด้วยแชต <code>/checkmount</code></div>
      <div class="mt-chips"><span class="mt-chip" data-mt="add">＋ เขตใหม่ ตรงที่ฉันยืน (รัศมี 30 ม.)</span></div>
      ${zones || `<div class="empty">ยังไม่มีเขต · ขี่ได้ทุกที่</div>`}
      <div class="sec h">🐎 ไอเทมพาหนะในกระเป๋า (หมวด พาหนะ)</div>
      <div class="mt-tip">ใช้ไอเทม = เรียกขี่ · ใช้อีกครั้ง = ลง · ไอเทมไม่หมดเมื่อใช้<br>ขายในร้านได้ หรือให้ผู้เล่นที่หน้า ผู้เล่น › 🎁 ให้ไอเทม · ไอเทมอื่นขี่ได้ด้วยผล "🐎 ขี่พาหนะ" ในตั้งค่าคำสั่งของไอเทม</div>
      ${items}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "พาหนะ" · v${esc(X.version)}</div></div>`;
  }
  function askNum(title, cur, unit, lo, hi, fn) { SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" }); }
  function edit(z) {
    SX.openSheet(`<h4>🚫 แก้เขตห้ามขี่</h4>
      <div class="op" data-pick="name"><div>ชื่อเขต<small style="display:block;color:var(--t8d8d94, #8d8d94)">${esc(z.name)}</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="r"><div>รัศมี<small style="display:block;color:var(--t8d8d94, #8d8d94)">${z.r} ม.</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="here"><div>📍 ย้ายกลางเขตมาตรงที่ฉันยืน</div></div>
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อเขต", "ไม่เกิน 30 ตัว", z.name, (t) => { if (!t.trim()) return false; act("zoneSet", { id: z.id, name: t.trim() }); }, { value: z.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "r") { askNum("รัศมีเขต", z.r, "ม.", 3, 500, (n) => act("zoneSet", { id: z.id, r: n })); return false; }
      if (v === "here") { act("zoneSet", { id: z.id, here: true }); return; }
      return false;
    });
  }
  function click(e) {
    const el = e.target.closest("[data-mt]"); if (!el || el.disabled) return !!e.target.closest(".mt");
    const d = el.dataset, a = d.mt;
    if (a === "add") { act("zoneAdd", {}); return true; }
    if (a === "edit") { const z = X.zones.find((x) => x.id === d.id); if (z) edit({ ...z }); return true; }
    if (a === "goto") { act("zoneGoto", { id: d.id }); return true; }
    if (a === "del") { const z = X.zones.find((x) => x.id === d.id); SX.askText("ลบเขต", `ลบ "${z ? z.name : ""}"? ผู้เล่นจะขี่พาหนะตรงนั้นได้`, null, () => act("zoneDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
