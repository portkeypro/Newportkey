// =====================================================================
// Portkey_Fishing v1.4.0: หน้า 🎣 ตกปลา ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 🏪 ร้าน (ร้านขายเหยื่อ / ร้านรับซื้อปลา) · 💰 ราคา (เหยื่อ / ปลา) · 📍 จุดตกปลา
// =====================================================================
(() => {
  const ID = "fishing";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "shop", open = "";
  const dm = (d) => (d == null ? "คนละแผนที่" : `${d < 10 ? d.toFixed(1) : Math.round(d)} ม.`);
  const TYPE_IC = { bait: "🪱", fish: "🐟", both: "🎣" };
  const typeName = (k) => { const t = (X.types || []).find(([x]) => x === k); return t ? t[1] : k; };
  const stallName = (k) => { const t = (X.stalls || []).find(([x]) => x === k); return t ? t[1] : k; };
  const npcName = (k) => { const t = (X.npcs || []).find(([x]) => x === k); return t ? t[1] : k; };
  const pic = (img, icon) => `<span class="ic pf-ic">${esc(icon)}${img ? `<img class="pf-pic" src="${esc(img)}" alt="" onerror="this.remove()">` : ""}</span>`;
  const askNum = (title, cur, unit, lo, hi, fn) => SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });

  function tabs() {
    const T = [["shop", "🏪 ร้าน"], ["price", "💰 ราคา"], ["spot", "📍 จุดตกปลา"]];
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pf="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function warns() {
    return [!X.bag ? "ไม่พบ Portkey_Bag · ซื้อขายไม่ได้" : "", !X.npcApi ? "เซิร์ฟไม่มีคำสั่งสร้าง NPC (Character) · ร้านไม่มีคนขาย แต่ยังกด E ได้" : "", !X.objApi ? "เซิร์ฟไม่มีคำสั่งวางของ (WorldObject) · ร้านไม่มีแผง" : ""]
      .filter(Boolean).map((w) => `<div class="pf-warn">⚠️ ${esc(w)}</div>`).join("");
  }
  // ---------------- 🏪 ร้าน ----------------
  function shopTab() {
    if (open) { const sh = X.shops.find((s) => s.id === open); if (sh) return shopDetail(sh); open = ""; }
    const rows = X.shops.map((s) => SX.row(`data-pf="open" data-id="${esc(s.id)}"`, `<span class="ic">${TYPE_IC[s.type] || "🎣"}</span>`,
      `${esc(s.name)} <span class="pf-bp">${esc(typeName(s.type))}</span>`,
      `${esc(npcName(s.npc))} · ${esc(stallName(s.stall.style))} · ${dm(s.d)}${s.status && s.status.npc !== "ok" ? ` · ⚠️ NPC ${esc(s.status.npc)}` : ""}`, `<span class="ch">›</span>`)).join("");
    return `${warns()}<div class="pf-tip">ไปยืนตรงที่จะให้คนขายยืน <b>หันหน้าไปทางที่ลูกค้าจะเดินมา</b> แล้วกดปุ่มด้านล่าง · แผงร้านขึ้นตรงหน้า NPC · ผู้เล่นเดินใกล้แล้วกด <b>E</b> เปิดร้าน</div>
      <div class="pf-chips"><span class="pf-chip on" data-pf="add" data-v="bait">＋ 🪱 ร้านขายเหยื่อ</span><span class="pf-chip on gold" data-pf="add" data-v="fish">＋ 🐟 ร้านรับซื้อปลา</span><span class="pf-chip on" data-pf="add" data-v="both">＋ 🎣 ร้านรวม</span></div>
      ${rows || `<div class="empty">ยังไม่มีร้าน · ผู้เล่นยังซื้อเหยื่อ / ขายปลาไม่ได้</div>`}
      <div class="sec h">⚙️ ตั้งค่า</div>
      ${SX.row(`data-pf="range"`, `<span class="ic">📏</span>`, "ระยะกด E ที่ร้าน", `${X.shopRangeM} ม.`, `<span class="ch">›</span>`)}`;
  }
  function shopDetail(s) {
    const st = s.status || {};
    const nudge = (k, v, l) => `<button class="btn sm" data-pf="nudge" data-k="${k}" data-v="${v}">${l}</button>`;
    return `<div class="pf-head"><button class="btn sm" data-pf="back">‹ ทั้งหมด</button><b>${TYPE_IC[s.type] || "🎣"} ${esc(s.name)}</b><button class="btn sm" data-pf="go">📍 วาร์ป</button><button class="btn sm d" data-pf="del">🗑</button></div>
      <div class="pf-tip">NPC: ${st.npc === "ok" ? "✅ ขึ้นแล้ว" : `⚠️ ${esc(st.npc || "?")}`} · แผง: ${st.stall === "ok" ? "✅ ขึ้นแล้ว" : st.stall === "off" ? "ไม่มี" : `⚠️ ${esc(st.stall || "?")}`} · ห่าง ${dm(s.d)}</div>
      ${SX.row(`data-pf="name"`, `<span class="ic">✏️</span>`, "ชื่อร้าน", esc(s.name), `<span class="ch">›</span>`)}
      ${SX.row(`data-pf="type"`, `<span class="ic">${TYPE_IC[s.type]}</span>`, "ประเภทร้าน", esc(typeName(s.type)), `<span class="ch">›</span>`)}
      ${SX.row(`data-pf="npc"`, `<span class="ic">🧙</span>`, "คนขาย (NPC)", esc(npcName(s.npc)), `<span class="ch">›</span>`)}
      ${SX.row(`data-pf="style"`, `<span class="ic">⛺</span>`, "แผงร้าน (ของในเกม)", esc(stallName(s.stall.style)), `<span class="ch">›</span>`)}
      ${SX.row("", `<span class="ic">🎣</span>`, "คันเบ็ดพิงข้างแผง", s.stall.pole ? "มี" : "ไม่มี", SX.sw(s.stall.pole, `data-pf="pole"`), false)}
      ${SX.row(`data-pf="move"`, `<span class="ic">📍</span>`, "ย้ายร้านมาตรงที่ฉันยืน", "NPC ยืนตรงนี้ หันตามที่คุณหัน", `<span class="ch">›</span>`)}
      <div class="sec h">⛺ ขยับแผง (ถ้าแผงลอย จม หรือหันผิดทาง)</div>
      <div class="pf-tip">ตอนนี้: หมุน ${s.stall.yaw}° · หน้า/หลัง ${s.stall.fwd} ซม. · ซ้าย/ขวา ${s.stall.side} ซม. · สูง/ต่ำ ${s.stall.z} ซม.</div>
      <div class="pf-nudge"><span>หมุน</span>${nudge("yaw", -90, "↺ 90°")}${nudge("yaw", -15, "↺ 15°")}${nudge("yaw", 15, "↻ 15°")}${nudge("yaw", 90, "↻ 90°")}</div>
      <div class="pf-nudge"><span>หน้า/หลัง</span>${nudge("fwd", -50, "◀ 50")}${nudge("fwd", -10, "◀ 10")}${nudge("fwd", 10, "10 ▶")}${nudge("fwd", 50, "50 ▶")}</div>
      <div class="pf-nudge"><span>ซ้าย/ขวา</span>${nudge("side", -50, "◀ 50")}${nudge("side", -10, "◀ 10")}${nudge("side", 10, "10 ▶")}${nudge("side", 50, "50 ▶")}</div>
      <div class="pf-nudge"><span>สูง/ต่ำ</span>${nudge("z", -20, "▼ 20")}${nudge("z", -5, "▼ 5")}${nudge("z", 5, "▲ 5")}${nudge("z", 20, "▲ 20")}</div>
      <div class="pf-chips"><span class="pf-chip" data-pf="reset">↩ ตำแหน่งแผงเริ่มต้น</span><span class="pf-chip" data-pf="respawn">🔄 สร้าง NPC + แผงใหม่</span></div>`;
  }
  // ---------------- 💰 ราคา ----------------
  function priceTab() {
    const baits = X.baits.map((b) => SX.row(`data-pf="bprice" data-id="${esc(b.id)}"`, pic(b.image, b.icon), esc(b.label), esc(b.note), `<b class="pf-price">${b.price}</b><span class="ch">›</span>`)).join("");
    const TN = { common: "ธรรมดา", rare: "หายาก", legend: "ตำนาน" };
    const fish = X.fish.map((f) => SX.row(`data-pf="fprice" data-id="${esc(f.id)}"`, pic(f.image, f.icon), `${esc(f.label)} <span class="pf-bp ${esc(f.tier)}">${TN[f.tier] || ""}</span>`, `แช่แข็ง ${Math.round(f.price * 1.2)} · ย่าง ${Math.round(f.price * 1.5)} · ไหม้ ${Math.round(f.price * 0.5)}`, `<b class="pf-price">${f.price}</b><span class="ch">›</span>`)).join("");
    return `${warns()}<div class="sec h">🪱 ราคาเหยื่อที่ร้าน (${esc(X.currency)})</div>${baits}
      ${SX.row("", `<span class="ic">🚫</span>`, "ไม่มีเหยื่อ = เหวี่ยงเบ็ดไม่ได้", X.baitNeed ? "เปิด · ต้องซื้อเหยื่อก่อนตก" : "ปิด · ไม่มีเหยื่อก็ตกได้ (ไม่มีโบนัส)", SX.sw(X.baitNeed, `data-pf="need"`), false)}
      <div class="sec h">🐟 ราคารับซื้อปลา (ตัวละ · ${esc(X.currency)})</div>${fish}`;
  }
  // ---------------- 📍 จุดตกปลา ----------------
  function spotTab() {
    const rows = X.spots.map((s) => `<div class="rw pf-row"><span class="ic">🎣</span><div class="t"><div class="a">${esc(s.name)}</div><div class="b">รัศมี ${s.r} ม.${s.custom ? "" : " (ค่ากลาง)"} · ${dm(s.d)}</div></div>
      <button class="btn sm" data-pf="sname" data-id="${esc(s.id)}">✎</button><button class="btn sm" data-pf="sr" data-id="${esc(s.id)}">📏</button><button class="btn sm" data-pf="sgo" data-id="${esc(s.id)}">📍</button><button class="btn sm d" data-pf="sdel" data-id="${esc(s.id)}">🗑</button></div>`).join("");
    return `<div class="pf-tip">ไปยืนริมน้ำแล้วกด ＋ · ผู้เล่นยืนในรัศมีแล้วร่ายเวทใส่น้ำ = เหวี่ยงเบ็ด</div>
      <div class="pf-chips"><span class="pf-chip on" data-pf="sadd">＋ จุดตกปลาตรงที่ฉันยืน</span></div>
      ${rows || `<div class="empty">ยังไม่มีจุดตกปลา</div>`}
      <div class="sec h">⚙️ ตั้งค่า</div>${SX.row(`data-pf="srad"`, `<span class="ic">📏</span>`, "รัศมีค่ากลาง", `${X.spotRadiusM} ม.`, `<span class="ch">›</span>`)}`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="pf">${tabs()}${tab === "price" ? priceTab() : tab === "spot" ? spotTab() : shopTab()}</div>`;
  }
  // ---------------- คลิก ----------------
  function click(e) {
    const el = e.target.closest && e.target.closest("[data-pf]");
    if (!el || !X) return false;
    const a = el.dataset.pf, d0 = el.dataset, sh = X.shops.find((s) => s.id === open);
    if (a === "tab") { tab = d0.v; open = ""; SX.renderAll(); return true; }
    if (a === "add") { SX.askText(`สร้าง${typeName(d0.v)}`, "ตั้งชื่อร้าน (ภาษาไทยได้) · NPC จะยืนตรงที่คุณยืน", typeName(d0.v), (t) => act("shopAdd", { type: d0.v, name: t }), { value: typeName(d0.v), max: 30, ok: "สร้างตรงนี้" }); return true; }
    if (a === "open") { open = d0.id; SX.renderAll(); return true; }
    if (a === "back") { open = ""; SX.renderAll(); return true; }
    if (a === "range") { askNum("ระยะกด E ที่ร้าน", X.shopRangeM, "เมตร", 1, 20, (n) => act("settings", { shopRangeM: n })); return true; }
    if (sh) {
      if (a === "go") { act("shopGo", { id: sh.id }); return true; }
      if (a === "del") { SX.askText("ลบร้าน", `ลบ "${sh.name}"? NPC กับแผงจะหายไป`, null, () => act("shopDel", { id: sh.id }), { ok: "ลบ", danger: true }); return true; }
      if (a === "name") { SX.askText("ชื่อร้าน", "", sh.name, (t) => { if (!t) return false; act("shopEdit", { id: sh.id, name: t }); }, { value: sh.name, max: 30, ok: "บันทึก" }); return true; }
      if (a === "type") { SX.pickList("ประเภทร้าน", X.types.map(([k, l]) => [k, `${TYPE_IC[k]} ${l}`, ""]), sh.type, (v) => act("shopEdit", { id: sh.id, type: v })); return true; }
      if (a === "npc") { SX.pickList("คนขาย (NPC)", X.npcs.map(([k, l]) => [k, l, k]), sh.npc, (v) => act("shopEdit", { id: sh.id, npc: v })); return true; }
      if (a === "style") { SX.pickList("แผงร้าน (ของในเกม)", X.stalls.map(([k, l]) => [k, l, ""]), sh.stall.style, (v) => act("shopEdit", { id: sh.id, style: v })); return true; }
      if (a === "pole") { act("shopEdit", { id: sh.id, pole: !sh.stall.pole }); return true; }
      if (a === "move") { SX.askText("ย้ายร้าน", `ย้าย "${sh.name}" มาตรงที่คุณยืน?`, null, () => act("shopEdit", { id: sh.id, moveHere: true }), { ok: "ย้ายมาตรงนี้" }); return true; }
      if (a === "nudge") { act("shopEdit", { id: sh.id, nudge: { [d0.k]: Number(d0.v) } }); return true; }
      if (a === "reset") { act("shopEdit", { id: sh.id, resetStall: true }); return true; }
      if (a === "respawn") { act("shopEdit", { id: sh.id, respawn: true }); return true; }
    }
    if (a === "bprice") { const b = X.baits.find((x) => x.id === d0.id); if (b) askNum(`ราคา${b.label}`, b.price, X.currency, 0, 1000000, (n) => act("baitPrice", { id: b.id, price: n })); return true; }
    if (a === "fprice") { const f = X.fish.find((x) => x.id === d0.id); if (f) askNum(`ราคารับซื้อ${f.label}`, f.price, `${X.currency} ต่อตัว`, 0, 1000000, (n) => act("fishPrice", { id: f.id, price: n })); return true; }
    if (a === "need") { act("settings", { baitNeed: !X.baitNeed }); return true; }
    if (a === "sadd") { SX.askText("จุดตกปลาใหม่", "ตั้งชื่อ (เว้นว่างได้)", "", (t) => act("spotAdd", { name: t }), { max: 30, ok: "เพิ่มตรงนี้" }); return true; }
    const sp = X.spots.find((s) => s.id === d0.id);
    if (sp) {
      if (a === "sname") { SX.askText("ชื่อจุดตกปลา", "", sp.name, (t) => { if (!t) return false; act("spotEdit", { id: sp.id, name: t }); }, { value: sp.name, max: 30, ok: "บันทึก" }); return true; }
      if (a === "sr") { askNum(`รัศมี ${sp.name}`, sp.r, "เมตร (0 = ใช้ค่ากลาง)", 0, 100, (n) => act("spotEdit", { id: sp.id, r: n })); return true; }
      if (a === "sgo") { act("spotGo", { id: sp.id }); return true; }
      if (a === "sdel") { SX.askText("ลบจุดตกปลา", `ลบ "${sp.name}"?`, null, () => act("spotDel", { id: sp.id }), { ok: "ลบ", danger: true }); return true; }
    }
    if (a === "srad") { askNum("รัศมีค่ากลาง", X.spotRadiusM, "เมตร", 1, 100, (n) => act("settings", { spotRadiusM: n })); return true; }
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
