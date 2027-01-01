// =====================================================================
// Portkey_Bag v2.33.0
// 1) window.PKItemPick : หน้าต่างเลือกของ (ค้นหาชื่อ/รหัส + ปุ่มหมวดจริง) ใช้ร่วมกันทุกที่ในหน้าไอเท็ม
//    field({ id, attrs, items, cats, none }) = ปุ่มเลือกของแทน <select> ยาว · เลือกแล้วยิง change ที่ input ที่ซ่อนอยู่ เหมือน select เดิม
// 2) หน้า "ไอเท็มผู้เล่นใหม่" ในเมนู ADMIN: เงินเริ่มต้น + ของที่แจกครั้งแรก
// =====================================================================
(() => {
  const SX = window.SX; if (!SX || window.PKItemPick) return;
  const { esc } = SX, ID = "newplayer", MAX = 20;
  const url = (p) => (/^(https?:|fw:|\/|data:)/.test(p) ? p : typeof window.PKBagImg === "function" ? window.PKBagImg(p) : `/Portkey_Bag/ui/${p}`);
  const pic = (x, cls) => `<span class="bagpk-pic ${cls || ""}">${x && x.image ? `<img src="${esc(url(x.image))}" alt="" loading="lazy" data-bagpk-fb="${esc(x.icon || "📦")}">` : esc((x && x.icon) || "📦")}</span>`;
  document.addEventListener("error", (e) => { const i = e.target; if (i && i.dataset && i.dataset.bagpkFb !== undefined) i.replaceWith(document.createTextNode(i.dataset.bagpkFb)); }, true);

  // ---------------- หน้าต่างเลือกของ ----------------
  let pk = null, lastCat = "";   // { src, current, used, onPick, q, cat }
  const rows = () => {
    const { catalog } = pk.src, q = pk.q.trim().toLowerCase();
    return Object.entries(catalog).filter(([id, it]) => (!pk.cat || it.category === pk.cat) && (!q || id.toLowerCase().includes(q) || String(it.label || "").toLowerCase().includes(q)));
  };
  function grid() {
    const list = rows();
    return list.map(([id, it]) => `<button type="button" class="bagpk-it${id === pk.current ? " on" : ""}" data-bagpk-id="${esc(id)}"${pk.used.includes(id) ? " disabled" : ""}>${pic(it)}<b>${esc(it.label || id)}</b><small>${esc(id)}</small>${pk.used.includes(id) ? `<i>เลือกแล้ว</i>` : ""}</button>`).join("")
      || `<div class="bagpk-none">ไม่เจอไอเท็มนี้${pk.cat ? " ในหมวดที่เลือก" : ""}</div>`;
  }
  function chips() {
    const n = {}; for (const it of Object.values(pk.src.catalog)) n[it.category] = (n[it.category] || 0) + 1;
    const all = [["", "ทั้งหมด", Object.keys(pk.src.catalog).length], ...pk.src.categories.filter((c) => n[c.id]).map((c) => [c.id, `${c.icon ? c.icon + " " : ""}${c.label}`, n[c.id]])];
    return all.map(([id, t, k]) => `<button type="button" class="bagpk-chip${id === pk.cat ? " on" : ""}" data-bagpk-cat="${esc(id)}">${esc(t)} <small>${k}</small></button>`).join("");
  }
  function close() { pk = null; const m = document.getElementById("bagpk"); if (m) m.remove(); }
  function open({ catalog, categories, current, used, onPick }) {
    close();
    pk = { src: { catalog: catalog || {}, categories: categories || [] }, current: current || "", used: (used || []).filter((x) => x !== current), onPick, q: "", cat: lastCat };
    if (!Object.values(pk.src.catalog).some((it) => it.category === pk.cat)) pk.cat = "";
    const m = document.createElement("div"); m.id = "bagpk"; m.className = "bagpk-back";
    m.innerHTML = `<div class="bagpk-box" role="dialog" aria-label="เลือกไอเท็ม"><div class="bagpk-top"><b>เลือกไอเท็ม</b><input class="bagpk-q" placeholder="ค้นหาชื่อหรือรหัส" autocomplete="off"><button type="button" class="bagpk-x" data-bagpk-close="1" aria-label="ปิด">×</button></div>
      <div class="bagpk-cats">${chips()}</div><div class="bagpk-grid">${grid()}</div></div>`;
    document.body.appendChild(m);
    const q = m.querySelector(".bagpk-q"), draw = () => { m.querySelector(".bagpk-grid").innerHTML = grid(); };
    q.addEventListener("input", () => { pk.q = q.value; draw(); });
    m.addEventListener("click", (e) => {
      e.stopPropagation();
      if (e.target === m || e.target.closest("[data-bagpk-close]")) return close();
      const c = e.target.closest("[data-bagpk-cat]"), it = e.target.closest("[data-bagpk-id]");
      if (c) { lastCat = pk.cat = c.dataset.bagpkCat; m.querySelector(".bagpk-cats").innerHTML = chips(); draw(); m.querySelector(".bagpk-grid").scrollTop = 0; } else if (it && !it.disabled) { const fn = pk.onPick, id = it.dataset.bagpkId; close(); fn(id); }
    });
    q.focus();
  }
  // Esc = ปิดหน้าต่างนี้ ไม่ใช่ปิดเมนู
  document.addEventListener("keydown", (e) => { if (pk && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);

  // ปุ่มเลือกของแทน select: ค่าอยู่ใน input ที่ซ่อนไว้
  let source = null;   // () => ({ catalog, categories }) ของหน้าไอเท็ม
  const face = (id, cat) => { const it = cat[id]; return it ? `${pic(it, "s")}<span class="bagpk-nm">${esc(it.label || id)}</span>` : `<span class="bagpk-nm">${id ? `${esc(id)} (ไม่มีแล้ว)` : "เลือกไอเท็ม"}</span>`; };
  const field = (value, attrs) => `<span class="bagpk-f"><button type="button" class="bagpk-btn" data-bagpk-open="1">${face(value, source ? source().catalog : {})}<span class="bagpk-dn">▾</span></button><input type="hidden" data-keep="no" ${attrs} value="${esc(value || "")}"></span>`;
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-bagpk-open]"); if (!b || !source || SX.S.viewAs) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const inp = b.parentNode.querySelector("input"), s = source();
    open({ ...s, current: inp.value, onPick(id) { inp.value = id; b.innerHTML = `${face(id, s.catalog)}<span class="bagpk-dn">▾</span>`; inp.dispatchEvent(new Event("change", { bubbles: true })); } });
  }, true);
  window.PKItemPick = { open, close, field, use(fn) { source = fn; }, get isOpen() { return !!pk; } };

  // ---------------- หน้า ไอเท็มผู้เล่นใหม่ ----------------
  let X = null, D = null, dirty = false;   // D = ร่าง { money, items: [{ itemId, n }] }
  const reset = () => { D = { money: X.money, items: X.items.map((x) => ({ ...x })) }; dirty = false; };
  const touch = () => { dirty = true; const b = document.querySelector("[data-npi=save]"); if (b) b.disabled = false; };
  const warn = (x) => { const it = X.catalog[x.itemId]; return !it ? "" : x.n > it.maxStack ? `ถือได้สูงสุด ${it.maxStack} ชิ้น จะได้เท่านี้` : ""; };
  const heavy = () => { const w = D.items.reduce((a, x) => a + Math.min(x.n, (X.catalog[x.itemId] || {}).maxStack || x.n) * ((X.catalog[x.itemId] || {}).weight || 0), 0); return w > X.maxWeight ? `ของทั้งหมดหนัก ${Math.round(w * 10) / 10} เกินกระเป๋า (${X.maxWeight}) ชิ้นท้ายๆ จะได้ไม่ครบ` : ""; };
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const cards = D.items.map((x, i) => {
      const it = X.catalog[x.itemId] || {};
      return `<div class="npi-card"><button type="button" class="npi-pick" data-npi="swap" data-i="${i}" title="เปลี่ยนไอเท็ม">${pic(it, "l")}<b>${esc(it.label || x.itemId)}</b></button>
        <label class="npi-n"><input class="in" type="number" min="1" max="999" data-keep="no" data-npi-n="${i}" value="${esc(x.n)}" aria-label="จำนวน">ชิ้น</label>
        <small class="npi-warn" data-npi-w="${i}">${esc(warn(x))}</small><button type="button" class="btn d sm" data-npi="del" data-i="${i}">เอาออก</button></div>`;
    }).join("");
    return `<div class="npi"><p class="npi-note">ได้ครั้งเดียวตอนเข้าเซิร์ฟครั้งแรก 1 บัญชีได้ครั้งเดียว คนที่เคยเข้าแล้วไม่ได้ย้อนหลัง</p>
      <label class="npi-money"><b>เงินเริ่มต้น</b><input class="in" type="number" min="0" data-keep="no" data-npi-money="1" value="${esc(D.money)}">${esc(X.currency)}</label>
      <div class="npi-head"><b>ไอเท็มที่ได้รับ</b><span>${D.items.length} / ${MAX}</span></div>
      <div class="npi-grid">${cards}${D.items.length < MAX ? `<button type="button" class="npi-add" data-npi="add"><span>＋</span>เพิ่มไอเท็ม</button>` : ""}</div>
      <div class="npi-foot"><small class="npi-warn" data-npi-heavy="1">${esc(heavy())}</small><button type="button" class="btn p" data-npi="save"${dirty ? "" : " disabled"}>บันทึก</button></div></div>`;
  }
  const pick = (current, fn) => open({ catalog: X.catalog, categories: X.categories, current, used: D.items.map((x) => x.itemId), onPick(id) { fn(id); dirty = true; SX.renderAll(); } });
  function edit(e) {
    const d = e.target.dataset, v = Number(e.target.value);
    if (d.npiMoney) { D.money = Math.max(0, Math.round(v) || 0); touch(); return false; }
    if (d.npiN === undefined) return false;
    const x = D.items[Number(d.npiN)]; if (!x) return false;
    x.n = Math.max(1, Math.min(999, Math.round(v) || 1)); touch();
    const w = document.querySelector(`[data-npi-w="${d.npiN}"]`), h = document.querySelector("[data-npi-heavy]");
    if (w) w.textContent = warn(x); if (h) h.textContent = heavy();
    return false;
  }
  SX.registerPage(ID, {
    render, input: edit,
    change(e) { edit(e); const d = e.target.dataset; if (d.npiN !== undefined && D.items[d.npiN]) e.target.value = D.items[d.npiN].n; if (d.npiMoney) e.target.value = D.money; return false; },
    click(e) {
      const b = e.target.closest("[data-npi]"); if (!b || !D) return false;
      const a = b.dataset.npi, i = Number(b.dataset.i);
      if (a === "add") pick("", (id) => D.items.push({ itemId: id, n: 1 }));
      else if (a === "swap") pick(D.items[i].itemId, (id) => { D.items[i].itemId = id; });
      else if (a === "del") { D.items.splice(i, 1); dirty = true; SX.renderAll(); }
      else if (a === "save") { dirty = false; b.disabled = true; SX.act(ID, "save", { money: D.money, items: D.items }); }
      return true;
    },
    // ข้อมูลใหม่จากเซิร์ฟ: ถ้ากำลังแก้ค้างอยู่ ไม่ทับร่าง
    data(d) { X = d && d.catalog ? d : X; if (!X) return false; if (!D || !dirty) reset(); else D.items = D.items.filter((x) => X.catalog[x.itemId]); const a = document.activeElement; return !(a && a.dataset && (a.dataset.npiN !== undefined || a.dataset.npiMoney)); },
  });
})();
