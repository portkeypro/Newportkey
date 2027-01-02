// =====================================================================
// Portkey_Gnome v0.2.0: หน้า โนม ในเมนู ADMIN (sixski-admin v1.9.0+)
// เลือกสวน · จำนวนโนม · ของรางวัล · ปักเขตในเกม (เมนูหดเหลือแผงเล็ก)
// =====================================================================
(() => {
  const ID = "gnome", SX = window.SX; if (!SX) return;
  const { esc, $ } = SX, act = (t, d) => SX.act(ID, t, d);
  let X = null, sel = "", fresh = "", all = false, wait = false, cat = null, q = "";
  const cur = () => (X && (X.list.find((g) => g.id === sel) || X.list[0])) || null;
  const pic = (x) => (x.image ? `<img src="${esc(/^(https?:|\/|data:|fw:)/.test(x.image) ? x.image : typeof window.PKBagImg === "function" ? window.PKBagImg(x.image) : `/Portkey_Bag/ui/${x.image}`)}" alt="" loading="lazy">` : `<span class="gi-ic">${esc(x.icon || "📦")}</span>`);
  const num = (g, k) => `<input class="in gnm-n" id="gnm-${k}" data-gnn="${k}" data-keep="no" inputmode="numeric" value="${g[k]}">`;
  const rule = (k) => `<input class="in gnm-n" id="gnm-${k}" data-gnr="${k}" data-keep="no" inputmode="decimal" value="${(X.rules || {})[k]}">`;
  const line = (ic, a, b, right) => `<div class="rw"><span class="ic">${ic}</span><div class="t"><div class="a">${a}</div>${b ? `<div class="b">${b}</div>` : ""}</div><span class="gnm-r">${right}</span></div>`;

  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const g = cur(), bar = `<div class="gnm-bar">${X.list.map((x) => `<button class="btn${x === g ? " p" : ""}" data-gn="sel" data-id="${esc(x.id)}">${esc(x.name)}${x.on ? "" : " (ปิด)"}</button>`).join("")}<button class="btn gnm-add" data-gn="add">＋ เพิ่มสวน</button></div>`;
    if (!g) return `${bar}<div class="empty">ยังไม่มีสวนโนม กด เพิ่มสวน แล้วเดินปักมุมในเกม</div>`;
    return `${bar}
      ${line("📐", "เขตและรูโนม", `${g.corners} มุม · ${g.holes} รู${g.flat ? " · ⚠️ วัดพื้นไม่ได้ ลองปักใหม่" : ""}`, `<button class="btn" data-gn="edit">ปรับในเกม</button>`)}
      ${line("👥", "จำนวนโนมในสวน", "โดนจับไปแล้ว ตัวใหม่โผล่จากรูแบบสุ่ม", `${num(g, "min")}<i>ถึง</i>${num(g, "max")}<i>ตัว</i>`)}
      ${line("⏱", "ตัวใหม่โผล่หลังโดนจับ", "", `${num(g, "respMin")}<i>ถึง</i>${num(g, "respMax")}<i>วินาที</i>`)}
      ${line("🎁", "โอกาสได้ของเมื่อขว้างพ้นเขต", "", `${num(g, "chance")}<i>%</i>`)}
      ${line("🧺", "ของที่สุ่มได้", !X.hasBag ? "⚠️ ไม่พบ Portkey_Bag" : g.items.length ? `สุ่ม 1 อย่าง จาก ${g.items.map((x) => esc(x.label)).join(", ")}` : "ยังไม่ได้เลือก ผู้เล่นจะไม่ได้ของ", `<button class="btn" data-gn="items">เลือกของ</button>`)}
      ${line("✋", "ระยะที่เอื้อมจับได้", "ใช้กับทุกสวนและโนมที่บุกแปลงผัก", `${rule("grabM")}<i>เมตร</i>`)}
      ${line("↔️", "โนมเว้นระยะห่างกัน", "ตอนเดินเล่นและโผล่จากรู · 0 = ไม่เลี่ยงกัน", `${rule("spaceM")}<i>เมตร</i>`)}
      ${line("💢", "คว้าพลาดแล้วจับไม่ได้", "กดซ้ำระหว่างนี้เริ่มนับใหม่ ถ้ากำลังวิ่งจะล้ม · 0 = ปิด", `${rule("missSec")}<i>วินาที</i>`)}
      ${line("🔊", "เสียงร้องตอนโดนจับ", "กดแล้วได้ยินตัวอย่างทันที", X.cries.map(([k, t]) => `<button class="btn sm${g.cry === k ? " p" : ""}" data-gn="cry" data-k="${k}">${esc(t)}</button>`).join(""))}
      ${line("👜", "กด G เก็บเข้ากระเป๋า", "ตั้งราคารับซื้อโนมได้ในหน้าร้านค้า", SX.sw(g.bag, 'data-gn="sw" data-k="bag"'))}
      ${line("🕳", "กองดินที่ปากรู", "", SX.sw(g.mound, 'data-gn="sw" data-k="mound"'))}
      ${line("🟢", "เปิดสวนนี้", "", SX.sw(g.on, 'data-gn="sw" data-k="on"'))}
      <div class="gnm-bar"><button class="btn" data-gn="goto">ไปที่สวน</button><button class="btn" data-gn="name">เปลี่ยนชื่อ</button><button class="btn d gnm-add" data-gn="del">ลบสวนนี้</button></div>`;
  }

  // ---------------- หน้าต่างจิ้มรูปเลือกของ (จิ้มแล้วบันทึกเลย) ----------------
  function grid() {
    const g = cur(), box = $("gnm-grid"); if (!g || !box) return;
    const on = new Set(g.items.map((x) => x.id)), t = q.trim().toLowerCase(), list = X.all || [], has = new Set(list.map((x) => x.cat));
    box.innerHTML = list.filter((x) => (t ? `${x.label} ${x.id}`.toLowerCase().includes(t) : !cat || x.cat === cat)).slice(0, 200)
      .map((x) => `<button class="gi${on.has(x.id) ? " on" : ""}" data-pick="i:${esc(x.id)}">${on.has(x.id) ? '<b class="gnm-ck">✓</b>' : ""}${pic(x)}<span>${esc(x.label)}</span></button>`).join("") || `<div class="empty">ไม่พบไอเทม</div>`;
    $("gnm-cats").innerHTML = [["", "ทั้งหมด"], ...(X.cats || []).filter((c) => has.has(c.id)).map((c) => [c.id, `${c.icon || ""} ${c.label}`.trim()])].map(([k, l]) => `<button class="btn sm${!t && k === (cat || "") ? " p" : ""}" data-pick="c:${esc(k)}">${esc(l)}</button>`).join("");
    $("gnm-done").textContent = `เสร็จ (${on.size})`;
  }
  function sheet() {
    q = "";
    SX.openSheet(`<h4>เลือกของที่สุ่มได้</h4><div class="gnm-bar" id="gnm-cats"></div><input id="gnm-q" class="in gnm-q" data-keep="no" placeholder="🔍 ค้นหาไอเทม" autocomplete="off"><div class="gnm-grid" id="gnm-grid"></div><div class="ba"><button class="btn p" id="gnm-done" data-cancel></button></div>`, (v) => {
      const g = cur(); if (v == null || !g) return false;
      if (v.startsWith("c:")) { cat = v.slice(2); q = ""; $("gnm-q").value = ""; grid(); return false; }
      const id = v.slice(2), on = !g.items.some((x) => x.id === id);
      g.items = on ? g.items.concat(X.all.filter((x) => x.id === id)) : g.items.filter((x) => x.id !== id);   // แสดงผลทันที เซิร์ฟยืนยันตามมา
      grid(); act("item", { id: g.id, item: id, on }); return false;
    });
    $("sheet-box").classList.add("wide"); $("gnm-q").addEventListener("input", (e) => { q = e.target.value; grid(); }); grid();
  }

  function click(e) {
    const el = e.target.closest("[data-gn]"); if (!el) return false;
    const a = el.dataset.gn, g = cur();
    if (a === "sel") { sel = el.dataset.id; SX.renderAll(); return true; }
    if (a === "add") { SX.askText("เพิ่มสวน", "ตั้งชื่อแล้วเมนูจะหด ให้เดินปักมุมในเกม", "ชื่อสวน", (v) => { if (!v || !v.trim()) return false; fresh = `gd${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`; act("add", { id: fresh, name: v.trim() }); }, { max: 30, ok: "ไปปักมุม" }); return true; }
    if (!g) return true;
    if (a === "edit" || a === "goto") act(a, { id: g.id });
    if (a === "cry") act("cry", { id: g.id, v: el.dataset.k });
    if (a === "sw") act("set", { id: g.id, k: el.dataset.k, v: !el.classList.contains("on") });
    if (a === "items") { all = wait = true; SX.get(ID); }
    if (a === "name") SX.askText("เปลี่ยนชื่อ", "", g.name, (v) => { if (!v || !v.trim()) return false; act("set", { id: g.id, k: "name", v: v.trim() }); }, { value: g.name, max: 30, ok: "บันทึก" });
    if (a === "del") SX.askText("ลบสวน", `ลบ "${g.name}"? เขตและรูที่ปักไว้จะหาย`, null, () => act("del", { id: g.id }), { ok: "ลบ", danger: true });
    return true;
  }
  function change(e) {
    const r = e.target.dataset && e.target.dataset.gnr; if (r) { act("rule", { k: r, v: e.target.value.trim().replace(",", ".") }); return true; }
    const k = e.target.dataset && e.target.dataset.gnn, g = cur(); if (!k || !g) return false;
    act("set", { id: g.id, k, v: e.target.value.trim() }); return true;
  }
  SX.registerPage(ID, {
    render, click, change, opts: () => ({ all }),
    data(d) {
      X = d && d.list ? d : null; if (!X) return true;
      if (fresh && X.list.some((g) => g.id === fresh)) { sel = fresh; fresh = ""; }
      if (wait && X.all) { wait = false; sheet(); } else grid();
      return true;
    },
  });
})();
