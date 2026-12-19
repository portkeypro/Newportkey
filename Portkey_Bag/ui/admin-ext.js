// =====================================================================
// Portkey_Bag: ส่วนขยายเมนู F6 (โหลดเข้าไปในหน้าเมนูของ Portkey_Admin)  v1.3.0
// แท็บ 🏪 ร้านค้า   : ร้านค้า / เติมสต็อก
// แท็บ 📦 ไอเท็ม    : ตั้งค่าหมวด / จัดหมวดหมู่ / ตั้งค่าไอเท็ม (คำสั่งคลิกขวา)
// แท็บ 📚 คลัง      : ท่าทาง / ของในมือ / รูป
// ⚙️ ตั้งค่า > 🎒 กระเป๋าและร้าน  + ปุ่ม ดูกระเป๋า / เงิน / ไอเท็ม ในแท็บผู้เล่น
// ทุกคำสั่งส่งเป็น "bag.xxx" ให้เซิร์ฟเวอร์ Portkey_Bag ตรวจสิทธิ์อีกครั้ง
// =====================================================================
(() => {
  const BASE = "/Portkey_Bag/ui/";
  const A = window.PKAdmin;
  const esc = A.esc, $ = A.$, val = A.val, P = A.P;
  const B = () => (A.S && A.S.ext && A.S.ext.bag) || null;
  const act = (type, data) => A.act(`bag.${type}`, data);
  const U = (p) => (!p || /^(https?:|\/|data:)/.test(p) ? p : BASE + p);   // พาธรูปของ Portkey_Bag
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const TAB_SHOP = "bag-shop", TAB_ITEMS = "bag-items", TAB_LIB = "bag-lib";

  // ---------------- สถานะของหน้า ----------------
  let shopDraft = null, reloadShop = false;
  let imgCat = "items", picker = null, viewedBag = null, bagSel = "", bagCat = "all";
  let catSel = "", catDraft = null, itemSel = "", itemDraft = null;
  let editCmd = -1;                       // คำสั่งที่กางแก้อยู่ (ลำดับในร่าง)
  let pendingOpenItem = "", pendingOpenCat = "";
  const lib = { mode: { anims: "mine", props: "mine" }, q: { anims: "", props: "" }, cat: { anims: "", props: "" }, res: { anims: null, props: null }, pending: { anims: false, props: false }, adding: "", editing: "", previewing: "" };
  let libTimer = 0;

  // ---------------- ตัวช่วย ----------------
  const CAT_LABEL = { items: "รูปสินค้า", signs: "รูปป้าย", icons: "ไอคอน" };
  const imgInfo = (p) => (B().images || []).find((x) => x.path === p);
  const imgTitle = (p) => { const i = imgInfo(p); return i ? (i.name || i.file) : (p || ""); };
  function thumb(p, fb = "📦", size = 44) {
    return p ? `<img class="pic" src="${esc(U(p))}" data-fb="${esc(fb)}" style="width:${size}px;height:${size}px">` : `<div class="icon" style="font-size:${Math.round(size * .6)}px">${esc(fb)}</div>`;
  }
  function pickField(key, cat, current, fb, allowNone) {
    return `<div class="pickbtn"><div class="th">${thumb(current, fb, 40)}</div>
      <div style="flex:1;min-width:0"><div>${current ? esc(imgTitle(current)) : `<span class="muted">(ไม่มี)</span>`}</div>${current ? `<div class="muted" style="font-size:11px;overflow:hidden;text-overflow:ellipsis">${esc(current)}</div>` : ""}</div>
      <button class="btn alt" data-bag-pick="${key}" data-cat="${cat}">เลือกรูป…</button>
      ${allowNone && current ? `<button class="btn bad" data-bag-clear="${key}">ไม่ใส่</button>` : ""}</div>`;
  }
  const cats = () => B().categories || [];
  const catOf = (id) => cats().find((c) => c.id === id) || null;
  const itemOptions = (sel) => Object.entries(B().catalog).map(([id, it]) => `<option value="${esc(id)}" ${id === sel ? "selected" : ""}>${esc(it.icon || "")} ${esc(it.label)} (${esc(id)})</option>`).join("");
  const npcLabel = (id) => { const f = B().npcList.find(([x]) => x === id); return f ? f[1] : id; };
  function npcSelect(id, current, disabled = false) {
    const known = B().npcList.some(([x]) => x === current);
    return `<select id="${id}" data-bag-npc="${id}" ${disabled ? "disabled" : ""}>
      ${B().npcList.map(([x, label]) => `<option value="${esc(x)}" ${x === current ? "selected" : ""}>${esc(label)}</option>`).join("")}
      <option value="__custom" ${current && !known ? "selected" : ""}>กำหนดเอง...</option></select>
      <input id="${id}-custom" placeholder="รหัสตัวละคร เช่น T3TownspersonMale3" value="${current && !known ? esc(current) : ""}" style="${current && !known ? "" : "display:none"}" ${disabled ? "disabled" : ""}>`;
  }
  const npcValue = (id) => { const v = val(id); return v === "__custom" ? val(id + "-custom").trim() : v; };
  const blurActive = () => { const a = document.activeElement; if (a && a.blur) a.blur(); };

  // จำรายการที่แก้ล่าสุด (เฉพาะเครื่องนี้)
  function recent(key) { try { return JSON.parse(localStorage.getItem("portkey.bag." + key) || "[]"); } catch { return []; } }
  function pushRecent(key, id) { try { localStorage.setItem("portkey.bag." + key, JSON.stringify([id, ...recent(key).filter((x) => x !== id)].slice(0, 5))); } catch { /* ไม่เป็นไร */ } }

  // ---------------- หน้าต่างเลือกรูป ----------------
  function openPicker(cat, current, onPick) { picker = { cat, current, q: "", onPick }; drawPicker(); }
  function drawPicker() {
    let m = $("bag-picker");
    if (!picker) { if (m) m.remove(); return; }
    if (!m) { m = document.createElement("div"); m.id = "bag-picker"; m.className = "modal show"; document.body.appendChild(m); }
    const q = picker.q.toLowerCase();
    const list = (B().images || []).filter((x) => x.cat === picker.cat && (!q || x.file.toLowerCase().includes(q) || (x.name || "").toLowerCase().includes(q)));
    m.innerHTML = `<div class="picker">
      <header><h1>🖼️ เลือก${CAT_LABEL[picker.cat]}</h1><input id="bag-pick-q" placeholder="🔍 ค้นหาชื่อรูป..." value="${esc(picker.q)}" style="width:200px">
        <button class="btn alt" data-bag-a="imagesRescan">🔄 โหลดรายการรูปใหม่</button><button class="x" data-bag-pick-close="1">&times;</button></header>
      <div class="gal">${list.map((x) => `<div class="cell ${x.path === picker.current ? "sel" : ""}" data-bag-path="${esc(x.path)}">
          ${x.isNew ? `<span class="new">ใหม่</span>` : ""}<div class="tw"><img src="${esc(U(x.path))}" alt=""></div>
          <div class="fn">${esc(x.file)}</div><div class="nk">${esc(x.name || "")}</div></div>`).join("") || `<div class="muted" style="grid-column:1/-1;padding:20px">ยังไม่มีรูปในโฟลเดอร์นี้ วางรูปแล้วกด "โหลดรายการรูปใหม่"</div>`}</div>
      <div class="foot"><span class="muted">📁 วางรูปเพิ่มที่ <b>${esc(B().imgFolder)}\\${picker.cat}\\</b> · รูปที่มีป้าย <span class="new" style="position:static">ใหม่</span> ผู้เล่นจะเห็นหลังพิมพ์ ensure Portkey_Bag</span></div>
    </div>`;
    const qi = $("bag-pick-q");
    qi.oninput = () => { picker.q = qi.value; const pos = qi.selectionStart; drawPicker(); const n = $("bag-pick-q"); n.focus(); n.setSelectionRange(pos, pos); };
    // คลิกรูป (div ไม่ใช่ปุ่ม จึงจับเองตรงนี้)
    m.onclick = (e) => {
      const c = e.target.closest("[data-bag-path]");
      if (!c || !picker) return;
      const fn = picker.onPick; const v = c.dataset.bagPath; picker = null; drawPicker(); fn(v);
    };
  }

  // ---------------- กล่องสร้าง (หมวดใหม่ / ไอเท็มใหม่) ----------------
  function createDialog(kind, catId) {
    const old = $("bag-dlg"); if (old) old.remove();
    const m = document.createElement("div");
    m.id = "bag-dlg"; m.className = "modal show";
    const title = kind === "cat" ? "🗂️ หมวดใหม่" : `📦 ไอเท็มใหม่ในหมวด ${esc(catOf(catId)?.label || "")}`;
    m.innerHTML = `<div class="box"><b style="color:var(--gold)">${title}</b>
      <div class="col"><label>รหัส (ภาษาอังกฤษตัวเล็ก ตัวเลข หรือ _ )</label><input id="bag-dlg-id" placeholder="${kind === "cat" ? "potion" : "pumpkin_juice"}" autocomplete="off"></div>
      <div class="col"><label>ชื่อที่แสดง</label><input id="bag-dlg-name" placeholder="${kind === "cat" ? "ยา" : "น้ำฟักทอง"}" autocomplete="off"></div>
      <div id="bag-dlg-err" class="err"></div>
      <div class="row" style="justify-content:flex-end"><button class="btn alt" id="bag-dlg-no">ยกเลิก</button>
        ${kind === "cat" ? `<button class="btn" id="bag-dlg-yes" data-go="1">สร้าง</button>` : `<button class="btn alt" id="bag-dlg-yes">สร้างแล้วจัดต่อ</button><button class="btn" id="bag-dlg-go" data-go="1">สร้างแล้วไปตั้งค่า</button>`}</div></div>`;
    document.body.appendChild(m);
    $("bag-dlg-id").focus();
    const errEl = $("bag-dlg-err");
    m.oninput = () => { errEl.textContent = ""; };
    const submit = (go) => {
      const id = $("bag-dlg-id").value.trim().toLowerCase(), name = $("bag-dlg-name").value.trim();
      if (!/^[a-z0-9_]{2,30}$/.test(id)) { errEl.textContent = "รหัสใช้ได้แค่ a-z 0-9 และ _ (2-30 ตัว)"; return; }
      if (kind === "cat" ? catOf(id) : B().catalog[id]) { errEl.textContent = "รหัสนี้มีอยู่แล้ว"; return; }
      if (!name) { errEl.textContent = "ใส่ชื่อที่แสดงก่อน"; return; }
      m.remove();
      if (kind === "cat") { pendingOpenCat = id; act("catCreate", { id, label: name }); }
      else { if (go) pendingOpenItem = id; act("itemCreate", { id, label: name, category: catId }); }
    };
    $("bag-dlg-no").onclick = () => m.remove();
    $("bag-dlg-yes").onclick = () => submit(kind === "cat");
    if ($("bag-dlg-go")) $("bag-dlg-go").onclick = () => submit(true);
    m.onkeydown = (e) => { if (e.key === "Enter") submit(kind === "cat"); if (e.key === "Escape") { e.stopPropagation(); m.remove(); } };
  }

  // ---------------- ช่องค้นหาแบบรายการเด้ง (autocomplete) ----------------
  // ยังไม่พิมพ์ = แค่ช่องค้นหา / คลิกที่ช่อง = 5 รายการที่แก้ล่าสุด / พิมพ์ = รายการตรงคำค้นไม่เกิน 8
  const AC = {
    "bag-cq": {
      all: () => cats().map((c) => ({ id: c.id, s: `${c.label} ${c.id}`, h: `${esc(c.icon || "📁")} ${esc(c.label)} <span class="muted">${esc(c.id)} · ${Object.values(B().catalog).filter((x) => x.category === c.id).length} ชิ้น</span>` })),
      recentKey: "recentCat",
      pick: (id) => { openCat(id); },
    },
    "bag-iq": {
      all: () => Object.entries(B().catalog).map(([id, it]) => ({ id, s: `${it.label} ${id} ${catOf(it.category)?.label || ""}`, h: `${esc(it.icon || "📦")} ${esc(it.label)} <span class="muted">${esc(id)} · ${esc(catOf(it.category)?.label || "")}</span>` })),
      recentKey: "recentItem",
      pick: (id) => { openItem(id); },
    },
  };
  let acState = { id: "", list: [], hl: 0 };
  function acShow(input) {
    const cfg = AC[input.id]; if (!cfg) return;
    const dd = $(input.id + "-dd"); if (!dd) return;
    const q = input.value.trim().toLowerCase();
    const all = cfg.all();
    const list = q ? all.filter((x) => x.s.toLowerCase().includes(q)).slice(0, 8)
      : recent(cfg.recentKey).map((id) => all.find((x) => x.id === id)).filter(Boolean).slice(0, 5);
    if (acState.id !== input.id) acState = { id: input.id, list: [], hl: 0 };
    acState.list = list;
    acState.hl = Math.min(acState.hl, Math.max(0, list.length - 1));
    dd.innerHTML = (q ? "" : list.length ? `<div class="ac-head">แก้ล่าสุด</div>` : "")
      + (list.map((x, i) => `<div class="ac-row ${i === acState.hl ? "hl" : ""}" data-ac="${esc(x.id)}">${x.h}</div>`).join("")
      || (q ? `<div class="ac-head">ไม่พบ${input.id === "bag-iq" ? " · เพิ่มไอเท็มได้ที่หน้า จัดหมวดหมู่" : ""}</div>` : `<div class="ac-head">พิมพ์เพื่อค้นหา</div>`));
    dd.style.display = "block";
  }
  function acHide(id) { const dd = $(id + "-dd"); if (dd) dd.style.display = "none"; }
  function acPick(inputId, id) { acHide(inputId); const inp = $(inputId); if (inp) inp.value = ""; blurActive(); AC[inputId].pick(id); }
  document.addEventListener("focusin", (e) => { if (e.target && AC[e.target.id]) { acState = { id: e.target.id, list: [], hl: 0 }; acShow(e.target); } });
  document.addEventListener("focusout", (e) => { if (e.target && AC[e.target.id]) setTimeout(() => acHide(e.target.id), 120); });
  document.addEventListener("mousedown", (e) => {
    const r = e.target.closest && e.target.closest("[data-ac]");
    if (!r) return;
    e.preventDefault();
    const dd = r.closest(".ac-dd");
    acPick(dd.id.replace(/-dd$/, ""), r.dataset.ac);
  });
  function acKey(e) {
    const inp = e.target;
    if (!inp || !AC[inp.id]) return false;
    if (e.key === "ArrowDown") { acState.hl = Math.min(acState.hl + 1, acState.list.length - 1); acShow(inp); e.preventDefault(); return true; }
    if (e.key === "ArrowUp") { acState.hl = Math.max(acState.hl - 1, 0); acShow(inp); e.preventDefault(); return true; }
    if (e.key === "Enter") { const x = acState.list[acState.hl]; if (x) acPick(inp.id, x.id); e.preventDefault(); return true; }
    if (e.key === "Escape") { acHide(inp.id); blurActive(); e.stopPropagation(); return true; }
    return false;
  }
  const acBox = (id, ph) => `<div class="ac"><input id="${id}" placeholder="${ph}" autocomplete="off"><div class="ac-dd" id="${id}-dd"></div></div>`;

  // ---------------- ตัวอย่างป้าย / การ์ด ----------------
  function signPreviewHtml(sign) {
    return `<div class="sprev"><span class="lbl">ตัวอย่าง · ยังไม่บันทึก</span><div>${PKSign.html(sign, B().settings.keys.shop, BASE).replace('class="pk-sign"', 'class="pk-sign pk-near"')}</div></div>`;
  }
  const refreshSignPreview = () => { const el = $("bag-sign-preview"); if (el && shopDraft) el.innerHTML = signPreviewHtml(shopDraft.sign); };
  function itemPreviewHtml(d) {
    const pic = d.image ? `<img class="pic" src="${esc(U(d.image))}" data-fb="${esc(d.icon || "📦")}">` : `<div class="icon">${esc(d.icon || "📦")}</div>`;
    const cur = esc(B().settings.currency);
    return `<div class="row" style="gap:14px;align-items:flex-start">
      <div class="col" style="align-items:center"><span class="muted">ในร้าน</span><div class="card" style="width:170px">${pic}<b>${esc(d.label || "ชื่อสินค้า")}</b><span>10 ${cur}</span><span class="muted" style="font-size:12px">${esc(d.desc || "")}</span><button class="btn" tabindex="-1">ซื้อ</button></div></div>
      <div class="col" style="align-items:center"><span class="muted">ในกระเป๋า</span><div class="card" style="width:110px;position:relative">${pic}<b style="font-size:12px">${esc(d.label || "ชื่อสินค้า")}</b><span class="muted">x1 · ⚖️${esc(d.weight ?? 1)}</span></div></div>
      <div class="col"><span class="muted">คลิกขวา</span><div class="ctxprev">${(cmdList(d) || []).map((c) => `<div>▸ ${esc(c.name)}</div>`).join("")}<div class="dim">🎁 ให้…</div><div class="dim">⭐ ติดดาว</div><div class="dim">⌨️ ตั้งปุ่มลัด</div><div class="dim danger">🗑️ ทิ้ง…</div></div></div></div>`;
  }
  // คำสั่งที่ผู้เล่นจะเห็น: ของไอเท็ม + ของหมวด
  function cmdList(d) { return [...(d.cmds || []), ...((catOf(d.category) || {}).cmds || [])]; }
  const refreshItemPreview = () => { const el = $("bag-item-preview"); if (el && itemDraft) el.innerHTML = itemPreviewHtml(itemDraft); };

  // =====================================================================
  // แท็บร้านค้า
  // =====================================================================
  function shopsPage() {
    if (shopDraft) return shopPanel();
    const list = B().shops.map((s) => `<tr><td><b>${esc(s.name)}</b><div class="muted">${esc(npcLabel(s.npc))}</div></td><td>${s.stock.length} รายการ</td>
      <td style="text-align:right"><button class="btn" data-bag-editshop="${esc(s.id)}">แก้ไข</button></td></tr>`).join("");
    return `<div class="box"><h3>ร้านค้าทั้งหมด</h3>
        <table><tr><th>ร้าน</th><th>สินค้า</th><th></th></tr>${list || `<tr><td class="muted">ยังไม่มีร้าน</td></tr>`}</table></div>
      ${P("shopManage") ? `<div class="box"><h3>สร้างร้านตรงที่ยืนอยู่</h3>
          <div class="two"><div class="col"><label>ชื่อร้าน</label><input id="bag-new-shop-name" value="ร้านค้าป้าแมว"></div>
          <div class="col"><label>NPC คนขาย</label>${npcSelect("bag-new-shop-npc", "AlbieWeekes")}</div></div>
          <div class="row"><button class="btn" data-bag-shopbuild="create">🎮 สร้างร้านในเกม (ย่อหน้าต่าง มีเงา NPC ให้ดู)</button></div></div>` : ""}`;
  }
  function shopPanel() {
    const d = shopDraft, g = d.sign, manage = P("shopManage"), dis = manage ? "" : "disabled";
    const cat = B().catalog;
    if (!Array.isArray(d.buyback)) d.buyback = [];
    const bl = d.buyback.map((l, i) => `<tr><td>${thumb(cat[l.itemId]?.image, cat[l.itemId]?.icon, 28)}</td><td><select data-bag-bl="${i}:itemId" ${dis}>${itemOptions(l.itemId)}</select></td>
      <td><input type="number" min="0" data-bag-bl="${i}:price" value="${l.price}" ${dis}></td>
      <td><input type="number" min="0" data-bag-bl="${i}:dayLimit" value="${l.dayLimit || 0}" title="0 = ไม่จำกัด" ${dis}></td>
      <td>${manage ? `<button class="btn bad" data-bag-delbl="${i}">×</button>` : ""}</td></tr>`).join("");
    const lines = d.stock.map((l, i) => `<tr><td>${thumb(cat[l.itemId]?.image, cat[l.itemId]?.icon, 28)}</td><td><select data-bag-sl="${i}:itemId" ${dis}>${itemOptions(l.itemId)}</select></td>
      <td><input type="number" min="0" data-bag-sl="${i}:price" value="${l.price}" ${dis}></td>
      <td><input type="checkbox" data-bag-sl="${i}:limited" ${l.limited ? "checked" : ""} ${dis}></td>
      <td>${l.limited ? `<input type="number" min="0" data-bag-sl="${i}:qty" value="${l.qty}" ${dis}>` : "∞"}</td>
      <td>${manage ? `<button class="btn bad" data-bag-delline="${i}">×</button>` : ""}</td></tr>`).join("");
    return `<div class="box"><div class="row"><button class="btn alt" data-bag-shopback="1">← ร้านทั้งหมด</button><h3 style="flex:1">แก้ร้าน: ${esc(d.name)}</h3></div>
      <div class="two"><div class="col"><label>ชื่อร้าน (หน้าต่างร้าน)</label><input id="bag-shop-name" value="${esc(d.name)}" ${dis}></div>
        <div class="col"><label>NPC คนขาย</label>${npcSelect("bag-shop-npc", d.npc, !manage)}</div></div></div>
      <div class="box"><h3>ป้ายเหนือหัว NPC</h3>
      <div class="col"><label>สไตล์ป้าย</label><div class="styles">
        <button class="st ${g.style === "plain" ? "on" : ""}" data-bag-sgstyle="plain" ${dis}>ป้ายธรรมดา</button>
        <button class="st ${g.style === "image" ? "on" : ""}" data-bag-sgstyle="image" ${dis}>นำเข้าป้าย (เลือกรูป)</button></div></div>
      ${g.style === "image" ? `<div class="col"><label>รูปป้าย</label>${pickField("sign.image", "signs", g.image, "🪧", false)}</div>
        <label class="perm" style="font-size:13px"><input type="checkbox" data-bag-sg="overlay" ${g.overlay ? "checked" : ""} ${dis}> เขียนข้อความทับบนรูปป้าย</label>` : ""}
      <div class="two"><div class="col"><label>ข้อความบนป้าย</label><input data-bag-sg="text" value="${esc(g.text)}" maxlength="40" ${dis}></div>
        <div class="col"><label>บรรทัดล่าง (ขึ้นตอนเข้าใกล้)</label><input data-bag-sg="sub" value="${esc(g.sub)}" maxlength="40" ${dis}></div></div>
      <div class="col"><label>ไอคอน (ไม่ใส่ก็ได้)</label>${pickField("sign.icon", "icons", g.icon, "➕", true)}</div>
      <div class="two"><div class="col"><label>สีตัวอักษร</label><input type="color" data-bag-sg="color" value="${esc(g.color)}" ${dis}></div>
        <div class="col"><label>ความสูงเหนือหัว (ซม.)</label><input type="number" data-bag-sg="height" value="${esc(g.height)}" min="0" max="300" ${dis}></div></div>
      <div id="bag-sign-preview">${signPreviewHtml(g)}</div></div>
      <div class="box"><h3>สินค้าในร้าน</h3>
      <table><tr><th></th><th>สินค้า</th><th>ราคา</th><th>จำกัด</th><th>เหลือ</th><th></th></tr>${lines || `<tr><td colspan="6" class="muted">ยังไม่มีสินค้า</td></tr>`}</table>
      ${manage ? `<div class="row"><button class="btn alt" data-bag-addline="1">+ เพิ่มสินค้าเข้าร้าน</button></div>` : ""}
      <div class="muted">ต้องการเติมของที่จำกัดจำนวน ใช้เมนู "เติมสต็อก" ทางซ้าย</div></div>
      <div class="box"><h3>💰 รับซื้อของ</h3><div class="muted">ผู้เล่นขายของในกระเป๋าให้ร้านนี้ได้ที่แท็บ "ขาย" · จำกัดต่อวัน = ต่อคนต่อวัน (0 = ไม่จำกัด)</div>
      <table><tr><th></th><th>ไอเท็มที่รับซื้อ</th><th>ราคารับซื้อ</th><th>จำกัดต่อวัน</th><th></th></tr>${bl || `<tr><td colspan="5" class="muted">ยังไม่รับซื้ออะไร</td></tr>`}</table>
      ${manage ? `<div class="row"><button class="btn alt" data-bag-addbl="1">+ เพิ่มของที่รับซื้อ</button></div>` : ""}</div>
      ${manage ? `<div class="row"><button class="btn" data-bag-saveshop="1">บันทึกร้าน</button><button class="btn alt" data-bag-shopbuild="move">🎮 ย้ายร้านในเกม</button>
      <span style="flex:1"></span><button class="btn bad" data-bag-a="shopDelete" data-id="${esc(d.id)}" data-confirm="ลบร้าน ${esc(d.name)}?">ลบร้าน</button></div>` : ""}`;
  }
  function stockPage() {
    const rows = B().shops.flatMap((s) => (s.stock || []).map((l, i) => ({ s, l, i }))).filter((x) => x.l.limited);
    const cat = B().catalog;
    return `<div class="box"><h3>เติมสต็อก</h3><div class="muted">ของที่จำกัดจำนวนจากทุกร้าน · สีแดง = หมดแล้ว · ทุกครั้งที่เติมจะบันทึกลง log</div>
      <table><tr><th>ร้าน</th><th></th><th>สินค้า</th><th>เหลือ</th><th>เติม</th></tr>${rows.map(({ s, l }) => `<tr>
        <td>${esc(s.name)}</td><td>${thumb(cat[l.itemId]?.image, cat[l.itemId]?.icon, 28)}</td><td>${esc(cat[l.itemId]?.label || l.itemId)}</td>
        <td class="${l.qty <= 0 ? "out" : ""}">${l.qty}</td>
        <td><div class="row" style="flex-wrap:nowrap"><input type="number" min="1" value="10" id="bag-rs-${esc(s.id)}-${esc(l.itemId)}" style="width:70px"><button class="btn" data-bag-restock="${esc(s.id)}|${esc(l.itemId)}">เติม</button></div></td></tr>`).join("")
        || `<tr><td colspan="5" class="muted">ยังไม่มีสินค้าที่จำกัดจำนวน (ติ๊ก "จำกัด" ในหน้าแก้ร้าน)</td></tr>`}</table></div>`;
  }

  // =====================================================================
  // แท็บไอเท็ม: ตั้งค่าหมวด / จัดหมวดหมู่ / ตั้งค่าไอเท็ม
  // =====================================================================
  function openCat(id) {
    const c = catOf(id); if (!c) return;
    catSel = id; catDraft = clone(c); catDraft.pos = cats().indexOf(c) + 1; editCmd = -1;
    pushRecent("recentCat", id);
    A.setSub(TAB_ITEMS, "cat");
  }
  function openItem(id) {
    const it = B().catalog[id]; if (!it) return;
    itemSel = id; itemDraft = { id, ...clone(it) }; editCmd = -1;
    pushRecent("recentItem", id);
    A.setSub(TAB_ITEMS, "item");
  }

  function catPage() {
    const c = catDraft && catOf(catDraft.id) ? catDraft : null;
    const n = c ? Object.values(B().catalog).filter((x) => x.category === c.id).length : 0;
    return `<div class="row toprow"><button class="btn" data-bag-newcat="1">➕ เพิ่มหมวด</button>${acBox("bag-cq", "🔍 ค้นหาหมวด (ชื่อหรือรหัส)")}</div>
      ${c ? `<div class="box"><h3>${esc(c.icon || "📁")} ${esc(c.label)} <span class="muted" style="font-weight:normal">${esc(c.id)} · ${n} ชิ้น</span></h3>
        <div class="three"><div class="col"><label>ชื่อหมวด</label><input data-bag-cd="label" value="${esc(c.label)}" maxlength="30"></div>
          <div class="col"><label>ไอคอน (อีโมจิ)</label><input data-bag-cd="icon" value="${esc(c.icon || "")}" maxlength="8"></div>
          <div class="col"><label>ลำดับในกระเป๋า</label><select data-bag-cd="pos">${cats().map((_, i) => `<option value="${i + 1}" ${i + 1 === c.pos ? "selected" : ""}>${i + 1}</option>`).join("")}</select></div></div></div>
      <div class="box"><h3>คำสั่งคลิกขวาที่ไอเท็มทุกชิ้นในหมวดนี้ได้</h3>${cmdEditor(c, "cat")}</div>
      <div class="row">${c.id === "other" ? `<span class="muted">หมวด "อื่น ๆ" ลบไม่ได้ (ใช้รับของจากหมวดที่ถูกลบ)</span>` : `<button class="btn bad" data-bag-a="catDelete" data-id="${esc(c.id)}" data-confirm="ลบหมวด ${esc(c.label)}? ของ ${n} ชิ้นในหมวดนี้จะย้ายไปหมวด &quot;อื่น ๆ&quot;">ลบหมวด</button>`}
        <span style="flex:1"></span><button class="btn" data-bag-savecat="1">บันทึกหมวด</button></div>`
      : `<div class="box empty-hint"><span class="muted">ค้นหาหมวดด้านบน หรือคลิกที่ช่องค้นหาเพื่อดูหมวดที่แก้ล่าสุด</span>
          <div class="row">${cats().map((x) => `<button class="pill" data-bag-opencat="${esc(x.id)}">${esc(x.icon || "📁")} ${esc(x.label)}</button>`).join("")}</div></div>`}`;
  }

  function sortPage() {
    const all = Object.entries(B().catalog);
    return `<div class="muted">ลากการ์ดไปวางในหมวดที่ต้องการ (บันทึกทันที) · คลิกการ์ดเพื่อตั้งค่าไอเท็มนั้น · กด ➕ เพื่อเพิ่มไอเท็มในหมวด</div>
      <div class="sortgrid">${cats().map((c) => {
        const items = all.filter(([, it]) => it.category === c.id);
        return `<div class="zone" data-bag-zone="${esc(c.id)}"><div class="zhead"><span>${esc(c.icon || "📁")} ${esc(c.label)}</span><span class="muted">${items.length} ชิ้น</span></div>
          <div class="zcards">${items.map(([id, it]) => `<div class="icard" data-bag-card="${esc(id)}" title="${esc(id)}">${thumb(it.image, it.icon, 36)}<span>${esc(it.label)}</span></div>`).join("")}
          <button class="icard add" data-bag-newitem="${esc(c.id)}"><span class="plus">➕</span><span>เพิ่ม</span></button></div></div>`;
      }).join("")}</div>`;
  }

  function itemPage() {
    const d = itemDraft && B().catalog[itemDraft.id] ? itemDraft : null;
    if (!d) return `<div class="row toprow">${acBox("bag-iq", "🔍 ค้นหาไอเท็ม (ชื่อ รหัส หรือหมวด)")}</div>
      <div class="box empty-hint"><span class="muted">ค้นหาไอเท็มด้านบน คลิกที่ช่องค้นหาเพื่อดูที่แก้ล่าสุด หรือคลิกการ์ดในหน้า "จัดหมวดหมู่"</span></div>`;
    const c = catOf(d.category);
    const f = (k, label, type = "text", extra = "") => `<div class="col"><label>${label}</label><input data-bag-it="${k}" type="${type}" value="${esc(d[k] ?? "")}" ${extra}></div>`;
    return `<div class="row toprow">${acBox("bag-iq", "🔍 ค้นหาไอเท็ม (ชื่อ รหัส หรือหมวด)")}</div>
      <div class="box"><h3>${esc(d.icon || "📦")} ${esc(d.label)} <span class="muted" style="font-weight:normal">${esc(d.id)} · หมวด ${esc(c ? c.label : "-")}</span></h3>
        <div class="three">${f("label", "ชื่อที่แสดง", "text", 'maxlength="40"')}${f("weight", "น้ำหนักต่อชิ้น", "number", 'min="0" step="0.5"')}${f("maxStack", "ถือได้สูงสุด (ชิ้น)", "number", 'min="1"')}</div>
        <div class="two"><div class="col"><label>รูป</label>${pickField("item.image", "items", d.image, d.icon || "📦", true)}</div>
          <div class="col"><label>อีโมจิ (ใช้แทนเมื่อไม่มีรูป)</label><input data-bag-it="icon" value="${esc(d.icon || "")}" maxlength="8"></div></div>
        <div class="col"><label>คำอธิบาย (แสดงตอนชี้ที่ไอเท็ม)</label><textarea data-bag-it="desc" maxlength="400">${esc(d.desc || "")}</textarea></div></div>
      <div class="box"><h3>คำสั่งคลิกขวาของไอเท็มนี้</h3>${cmdEditor(d, "item")}
        ${c && (c.cmds || []).length ? `<div class="muted" style="margin-top:4px">จากหมวด ${esc(c.label)} (แก้ที่หน้าตั้งค่าหมวด)</div>
          ${c.cmds.map((x) => `<div class="cmdrow inherited"><b>${esc(x.name)}</b><span class="muted">${esc(cmdSummary(x))}</span><button class="btn alt" data-bag-opencat="${esc(c.id)}">ไปที่หมวด</button></div>`).join("")}` : ""}</div>
      <div class="box"><h3>👁️ ตัวอย่างที่ผู้เล่นเห็น</h3><div id="bag-item-preview">${itemPreviewHtml(d)}</div></div>
      <div class="row"><button class="btn bad" data-bag-a="catalogDelete" data-id="${esc(d.id)}" data-confirm="ลบไอเท็ม ${esc(d.label)}? จะถูกเอาออกจากทุกร้าน (ของที่ผู้เล่นมีอยู่จะใช้ไม่ได้)">ลบไอเท็ม</button>
        <span style="flex:1"></span><button class="btn" data-bag-saveitem="1">บันทึกไอเท็ม</button></div>`;
  }

  // ---------------- ตัวแก้คำสั่งคลิกขวา (ใช้ทั้งหมวดและไอเท็ม) ----------------
  const FX = {
    anim: ["🎬", "ท่าทาง + ของในมือ"], heal: ["❤️", "ฮีล"], give: ["🎁", "ให้ไอเท็ม"],
    money: ["💰", "เงิน"], msg: ["💬", "ข้อความ / ป๊อปอัป"], warp: ["📍", "วาร์ป"],
  };
  // ผลทั้งหมด: ของ Portkey_Bag + ที่ resource อื่นเพิ่มเข้ามา (v1.2.0)
  const customFx = () => (B().customEffects || []);
  function fxDefs() {
    const out = { ...FX };
    for (const c of customFx()) out[c.type] = [c.icon || "✨", c.label];
    return out;
  }
  const libName = (kind, p) => { const e = (B().library[kind] || []).find((x) => x.path === p); return e ? e.name : (p ? p.slice(p.lastIndexOf("/") + 1).split(".")[0] : ""); };
  function cmdSummary(c) {
    const defs = fxDefs();
    const parts = (c.effects || []).map((e) => defs[e.type] ? defs[e.type][1].split(" ")[0] : e.type);
    if (c.consume > 0) parts.push(`ใช้แล้วหมด ${c.consume}`);
    if (c.cooldown > 0) parts.push(`คูลดาวน์ ${c.cooldown} วิ`);
    if (c.closeBag === false) parts.push("ไม่ปิดกระเป๋า");
    return parts.join(" · ") || "ยังไม่มีผล";
  }
  function libOptions(kind, cur, noneLabel) {
    const list = B().library[kind] || [];
    const known = !cur || list.some((x) => x.path === cur);
    return `<option value="">${noneLabel}</option>${!known ? `<option value="${esc(cur)}" selected>(เดิม) ${esc(libName(kind, cur))}</option>` : ""}
      ${list.map((x) => `<option value="${esc(x.path)}" ${x.path === cur ? "selected" : ""}>${esc(x.name)}</option>`).join("")}`;
  }
  function fxRow(e, i) {
    const h = fxDefs()[e.type] || ["⚠", `${e.type} (ต้องเปิด resource ที่เป็นเจ้าของ)`];
    let f = "";
    const cdef = customFx().find((x) => x.type === e.type);
    if (cdef) {
      f = cdef.fields.map((fd) => {
        const v = e[fd.key] ?? fd.default;
        if (fd.kind === "select") return `<span class="muted">${esc(fd.label)}</span><select data-bag-ef="${i}:${esc(fd.key)}">${(fd.options || []).map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? "selected" : ""}>${esc(ol)}</option>`).join("")}${v && !(fd.options || []).some(([ov]) => String(ov) === String(v)) ? `<option value="${esc(v)}" selected>${esc(v)} (ไม่มีแล้ว)</option>` : ""}</select>`;
        if (fd.kind === "number") return `<span class="muted">${esc(fd.label)}</span><input type="number" data-bag-ef="${i}:${esc(fd.key)}" value="${esc(v)}" style="width:70px">`;
        if (fd.kind === "checkbox") return `<label class="perm"><input type="checkbox" data-bag-ef="${i}:${esc(fd.key)}" ${v ? "checked" : ""}> ${esc(fd.label)}</label>`;
        return `<span class="muted">${esc(fd.label)}</span><input data-bag-ef="${i}:${esc(fd.key)}" value="${esc(v)}" maxlength="200">`;
      }).join("");
    }
    if (e.type === "anim") {
      f = `<select data-bag-ef="${i}:clip">${libOptions("anims", (e.clips || [])[0] || "", "(ไม่มีท่า)")}</select>
        <select data-bag-ef="${i}:prop">${libOptions("props", e.prop || "", "(ไม่ถือของ)")}</select>
        <input type="number" data-bag-ef="${i}:seconds" value="${esc(e.seconds ?? 3)}" min="0.5" max="30" step="0.5" style="width:60px"><span class="muted">วิ</span>
        <button class="btn alt" data-bag-tryfx="${i}">▶ ลอง</button>`;
    } else if (e.type === "heal") f = `<input type="number" data-bag-ef="${i}:amount" value="${esc(e.amount ?? 100)}" min="1" style="width:80px"><span class="muted">HP</span>`;
    else if (e.type === "give") f = `<select data-bag-ef="${i}:itemId">${itemOptions(e.itemId)}</select><input type="number" data-bag-ef="${i}:qty" value="${esc(e.qty ?? 1)}" min="1" style="width:60px"><span class="muted">ชิ้น</span>`;
    else if (e.type === "money") f = `<input type="number" data-bag-ef="${i}:amount" value="${esc(e.amount ?? 50)}" style="width:90px"><span class="muted">${esc(B().settings.currency)} (ติดลบ = หัก)</span>`;
    else if (e.type === "msg") f = `<input data-bag-ef="${i}:text" value="${esc(e.text || "")}" maxlength="200" placeholder="ข้อความ" style="flex:1;min-width:140px"><select data-bag-ef="${i}:mode"><option value="chat" ${e.mode !== "popup" ? "selected" : ""}>ในแชต</option><option value="popup" ${e.mode === "popup" ? "selected" : ""}>ป๊อปอัปกลางจอ</option></select>`;
    else if (e.type === "warp") {
      const ws = B().warps || [];
      f = ws.length ? `<select data-bag-ef="${i}:warp"><option value="">— เลือกจุด —</option>${ws.map((w) => `<option value="${esc(w)}" ${w === e.warp ? "selected" : ""}>${esc(w)}</option>`).join("")}${e.warp && !ws.includes(e.warp) ? `<option value="${esc(e.warp)}" selected>${esc(e.warp)} (ไม่มีแล้ว)</option>` : ""}</select>`
        : `<span class="muted">ยังไม่มีจุดวาร์ป (บันทึกที่แท็บ 📍 วาร์ป)</span>`;
    }
    return `<div class="fx"><span class="fxh">${h[0]} ${h[1]}</span>${f}<span style="flex:1"></span>
      <button class="btn alt mini" data-bag-fxmove="${i}:-1" title="เลื่อนขึ้น">▲</button><button class="btn alt mini" data-bag-fxmove="${i}:1" title="เลื่อนลง">▼</button>
      <button class="btn bad mini" data-bag-fxdel="${i}" title="ลบผลนี้">×</button></div>`;
  }
  function cmdEditor(owner, scope) {
    const list = owner.cmds || [];
    const rows = list.map((c, i) => i === editCmd ? `<div class="cmdedit">
        <div class="row"><input data-bag-cf="name" value="${esc(c.name)}" maxlength="20" style="width:160px;font-weight:600" placeholder="ชื่อคำสั่ง เช่น ดื่ม">
          <span style="flex:1"></span><button class="btn alt" data-bag-trycmd="1">▶ ลองทั้งคำสั่ง</button><button class="btn alt" data-bag-cmdclose="1">ย่อ</button></div>
        <div class="muted">ผลจะทำงานตามลำดับจากบนลงล่าง</div>
        ${(c.effects || []).map((e, j) => fxRow(e, j)).join("") || `<div class="muted">ยังไม่มีผล เลือกจาก "+ เพิ่มผล…"</div>`}
        <div class="row"><select data-bag-addfx="1"><option value="">+ เพิ่มผล…</option>${Object.entries(fxDefs()).map(([k, v]) => `<option value="${esc(k)}">${esc(v[0])} ${esc(v[1])}</option>`).join("")}</select></div>
        <div class="row opts"><label>ใช้แล้วหมด <input type="number" data-bag-cf="consume" value="${esc(c.consume)}" min="0" max="99" style="width:56px"> ชิ้น</label>
          <label>คูลดาวน์ <input type="number" data-bag-cf="cooldown" value="${esc(c.cooldown)}" min="0" style="width:66px"> วิ</label>
          <label class="perm"><input type="checkbox" data-bag-cf="closeBag" ${c.closeBag !== false ? "checked" : ""}> ปิดกระเป๋าหลังใช้</label></div></div>`
      : `<div class="cmdrow"><b>${esc(c.name)}</b><span class="muted">${esc(cmdSummary(c))}</span>
        <button class="btn alt mini" data-bag-cmdmove="${i}:-1" title="เลื่อนขึ้น">▲</button><button class="btn alt mini" data-bag-cmdmove="${i}:1" title="เลื่อนลง">▼</button>
        <button class="btn" data-bag-cmdedit="${i}">แก้ไข</button><button class="btn bad mini" data-bag-cmddel="${i}" title="ลบคำสั่ง">×</button></div>`).join("");
    return `${rows || `<div class="muted">ยังไม่มีคำสั่ง${scope === "item" ? "ของไอเท็มนี้" : "ของหมวด"}</div>`}
      ${list.length < 8 ? `<div class="row"><button class="btn alt" data-bag-cmdadd="1">+ เพิ่มคำสั่ง</button></div>` : ""}`;
  }
  const draftOwner = () => (A.sub(TAB_ITEMS) === "cat" ? catDraft : itemDraft);
  function newEffect(type) {
    const cdef = customFx().find((x) => x.type === type);
    if (cdef) {
      const e = { type };
      for (const f of cdef.fields) e[f.key] = f.kind === "select" && !f.default && (f.options || [])[0] ? f.options[0][0] : f.default;
      return e;
    }
    const firstItem = Object.keys(B().catalog)[0] || "";
    return { anim: { type, clips: [], prop: "", seconds: 3 }, heal: { type, amount: 100 }, give: { type, itemId: firstItem, qty: 1 },
      money: { type, amount: 50 }, msg: { type, text: "", mode: "chat" }, warp: { type, warp: (B().warps || [])[0] || "" } }[type];
  }

  // =====================================================================
  // แท็บคลัง: ท่าทาง / ของในมือ / รูป
  // =====================================================================
  const KIND_TXT = { anims: { one: "ท่า", play: "กำลังเล่นท่า", ph: "ค้นหา เช่น drink, sit, dance, laugh" }, props: { one: "ของ", play: "กำลังถือ", ph: "ค้นหา เช่น potion, book, butterbeer" } };
  function libPage(kind) {
    const mode = lib.mode[kind], L = B().library[kind] || [];
    const total = (B().gameTotals || {})[kind] || 0;
    const cats2 = mode === "mine" ? [...new Set(L.map((x) => x.cat))] : ((B().gameCats || {})[kind] || []);
    const canEdit = P("library");
    return `${lib.previewing ? `<div class="playbar">▶ ${KIND_TXT[kind].play} <b>${esc(lib.previewing)}</b> บนตัวคุณ<span style="flex:1"></span><button class="btn alt" data-bag-a="previewStop">หยุด</button></div>` : ""}
      <div class="row"><button class="pill ${mode === "mine" ? "on" : ""}" data-bag-libmode="mine">คลังของเซิร์ฟ (${L.length})</button>
        <button class="pill ${mode === "game" ? "on" : ""}" data-bag-libmode="game">ค้นจากไฟล์เกม (${total.toLocaleString()})</button></div>
      <input id="bag-lq" data-kind="${kind}" placeholder="🔍 ${KIND_TXT[kind].ph}" value="${esc(lib.q[kind])}" autocomplete="off" style="width:100%">
      <div class="row chips"><button class="pill ${!lib.cat[kind] ? "on" : ""}" data-bag-libcat="">ทั้งหมด</button>${cats2.map((c) => `<button class="pill ${c === lib.cat[kind] ? "on" : ""}" data-bag-libcat="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div class="box" id="bag-lib-list">${libListHtml(kind)}</div>
      ${mode === "mine" && canEdit ? `<div class="box"><h3>เพิ่มเองด้วยพาธ</h3><div class="row"><input id="bag-lib-path" placeholder="/Game/Animation/.../ชื่อ.ชื่อ" style="flex:2;min-width:200px"><input id="bag-lib-name" placeholder="ชื่อภาษาไทย" style="flex:1"><button class="btn" data-bag-libaddpath="${kind}">เพิ่ม</button></div></div>` : ""}
      <div class="muted">${mode === "mine" ? `ท่าทางและของในมือที่อยู่ในคลังของเซิร์ฟเท่านั้น ที่เลือกได้ตอนตั้งค่าคำสั่งคลิกขวา` : `ท่าไหนเล่นกับตัวละครผู้เล่นได้จริง ต้องกด ▶ ลองก่อน (บางท่าเป็นของ NPC เฉพาะ)`}</div>`;
  }
  function libListHtml(kind) {
    const mode = lib.mode[kind], canEdit = P("library");
    const q = lib.q[kind].trim().toLowerCase(), cat = lib.cat[kind];
    if (mode === "mine") {
      const rows = (B().library[kind] || []).filter((x) => (!cat || x.cat === cat) && (!q || `${x.name} ${x.path}`.toLowerCase().includes(q)));
      return rows.map((x) => lib.editing === x.id
        ? `<div class="lrow edit"><input id="bag-le-name" value="${esc(x.name)}" maxlength="40" style="flex:1"><input id="bag-le-cat" value="${esc(x.cat)}" maxlength="20" style="width:110px"><button class="btn" data-bag-libsave="${esc(x.id)}">บันทึก</button><button class="btn alt" data-bag-libedit="">ยกเลิก</button></div>`
        : `<div class="lrow"><div class="nm"><b>${esc(x.name)}</b> <span class="muted">${esc(x.path.slice(x.path.lastIndexOf("/") + 1).split(".")[0])}</span></div><span class="tagc">${esc(x.cat)}</span>
          <button class="btn alt mini" data-bag-try="${esc(x.path)}" data-name="${esc(x.name)}" title="ลองบนตัวเอง">▶</button>
          ${canEdit ? `<button class="btn alt mini" data-bag-libedit="${esc(x.id)}" title="แก้ชื่อ">✏️</button><button class="btn bad mini" data-bag-a="libDelete" data-kind="${kind}" data-id="${esc(x.id)}" data-confirm="ลบ ${esc(x.name)} ออกจากคลัง?" title="ลบ">×</button>` : ""}</div>`).join("")
        || `<div class="muted">ไม่มีรายการ${q || cat ? "ที่ตรงกับคำค้น" : " กด \"ค้นจากไฟล์เกม\" เพื่อหาแล้วเพิ่มเข้าคลัง"}</div>`;
    }
    const r = lib.res[kind];
    if (!r) return `<div class="muted">กำลังค้นหา…</div>`;
    const head = `<div class="muted">พบ ${r.total.toLocaleString()} รายการ${r.total > 60 ? ` · แสดง ${r.offset + 1}-${Math.min(r.total, r.offset + 60)}` : ""}</div>`;
    const rows = r.rows.map((x) => `<div class="lrow">${x.inLib ? `<span class="star" title="อยู่ในคลังแล้ว">⭐</span>` : ""}<div class="nm">${esc(x.name)}</div><span class="tagc">${esc(x.cat)}</span>
        <button class="btn alt mini" data-bag-try="${esc(x.path)}" data-name="${esc(x.name)}" title="ลองบนตัวเอง">▶</button>
        ${!x.inLib && canEdit ? `<button class="btn alt" data-bag-libadd="${esc(x.path)}">⭐ เพิ่ม</button>` : ""}</div>
        ${lib.adding === x.path ? `<div class="lrow edit"><input id="bag-la-name" placeholder="ตั้งชื่อภาษาไทย" maxlength="40" style="flex:1"><button class="btn" data-bag-libaddok="${esc(x.path)}" data-cat="${esc(x.cat)}">บันทึกเข้าคลัง</button><button class="btn alt" data-bag-libadd="">ยกเลิก</button></div>` : ""}`).join("");
    const pager = r.total > 60 ? `<div class="row" style="justify-content:center">${r.offset > 0 ? `<button class="btn alt" data-bag-libpage="-60">← ก่อนหน้า</button>` : ""}${r.offset + 60 < r.total ? `<button class="btn alt" data-bag-libpage="60">ถัดไป →</button>` : ""}</div>` : "";
    return head + (rows || `<div class="muted">ไม่พบ ลองคำค้นอื่น (ชื่อในเกมเป็นภาษาอังกฤษ)</div>`) + pager;
  }
  function libSearch(kind, offset = 0) { lib.pending[kind] = true; act("libSearch", { kind, q: lib.q[kind], cat: lib.cat[kind], offset }); }
  function updateLibList(kind) { const el = $("bag-lib-list"); if (el && A.sub(TAB_LIB) === kind) el.innerHTML = libListHtml(kind); }

  function imagesPage() {
    const list = (B().images || []).filter((x) => x.cat === imgCat);
    const count = (c) => (B().images || []).filter((x) => x.cat === c).length;
    return `<div class="box"><div class="row"><h3 style="flex:1">คลังรูป</h3><button class="btn alt" data-bag-a="imagesRescan">🔄 โหลดรายการรูปใหม่</button></div>
      <div class="row">${Object.keys(CAT_LABEL).map((c) => `<button class="pill ${c === imgCat ? "on" : ""}" data-bag-imgcat="${c}">${CAT_LABEL[c]} (${count(c)})</button>`).join("")}</div>
      <div class="muted">📁 วางรูปที่ <b>${esc(B().imgFolder)}\\${imgCat}\\</b> (png, webp, jpg, gif) แล้วกดโหลดรายการรูปใหม่ · ตั้งชื่อเล่นภาษาไทยไว้ให้หาง่ายตอนเลือก · ผู้เล่นจะเห็นรูปใหม่หลังพิมพ์ ensure Portkey_Bag</div>
      <div class="lib">${list.map((x) => `<div class="libcell">${x.isNew ? `<span class="new">ใหม่</span>` : ""}<div class="tw"><img src="${esc(U(x.path))}" alt=""></div>
        <div class="fn">${esc(x.file)}</div>
        ${P("images") ? `<div class="row" style="flex-wrap:nowrap"><input data-bag-imgname="${esc(x.path)}" value="${esc(x.name || "")}" placeholder="ชื่อเล่น" style="flex:1;min-width:0"><button class="btn" data-bag-saveimg="${esc(x.path)}">✓</button></div>` : `<div class="nk">${esc(x.name || "")}</div>`}
      </div>`).join("") || `<div class="muted">ยังไม่มีรูปในโฟลเดอร์นี้</div>`}</div></div>`;
  }

  // =====================================================================
  // ⚙️ ตั้งค่า > กระเป๋าและร้าน
  // =====================================================================
  function settingsPage() {
    const s = B().settings;
    const f = (id, label, v, type = "text") => `<div class="col"><label>${label}</label><input id="bag-set-${id}" type="${type}" value="${esc(v)}"></div>`;
    return `<div class="box"><h3>ตั้งค่ากระเป๋าและร้านค้า</h3>
      <div class="perms">${f("maxWeight", "น้ำหนักกระเป๋าสูงสุด", s.maxWeight, "number")}${f("startMoney", "เงินเริ่มต้นผู้เล่นใหม่", s.startMoney, "number")}
      ${f("currency", "ชื่อเงิน", s.currency)}${f("giveRangeM", "ระยะส่งของ (เมตร)", s.giveRangeM, "number")}
      ${f("shopRangeM", "ระยะซื้อของที่ร้าน (เมตร)", s.shopRangeM, "number")}
      <label class="perm" style="align-self:end"><input type="checkbox" id="bag-set-openAnim" ${s.openAnim ? "checked" : ""}> แอนิเมชันตอนเปิดกระเป๋า</label>
      ${f("key-bag", "ปุ่มเปิดกระเป๋า", s.keys.bag)}${f("key-shop", "ปุ่มเปิดร้าน", s.keys.shop)}
      ${s.keys.hot.map((k, i) => f(`key-hot${i}`, `ปุ่มลัดช่อง ${i + 1}`, k)).join("")}</div>
      <div class="muted">ชื่อปุ่ม: a-z, 0-9, f1-f12, numpad0-numpad9 (ห้ามใช้ปุ่มที่เกมใช้อยู่ เช่น F10, P, L, I, J, M, Tab, F1-F4, 1-8)</div>
      <button class="btn" data-bag-a="settingsSave">บันทึก</button></div>`;
  }

  // =====================================================================
  // แท็บผู้เล่น: ปุ่ม + หน้าต่างกระเป๋าซ้อน (ดูอย่างเดียว)
  // =====================================================================
  function playerPanel(p, ctx) {
    if (!B()) return "";
    const can = (k) => P(k) && (ctx.self || p.canManage);
    let h = "";
    if (can("viewBag")) h += `<div class="row" style="border-top:1px solid var(--line);padding-top:8px"><button class="btn" data-bag-a="viewBag" data-sid="${p.sid}">🎒 ดูกระเป๋า</button></div>`;
    if (can("money")) h += `<div class="row"><label>เงิน</label><input id="bag-money-amt" type="number" placeholder="+100 / -50" style="width:110px"><button class="btn" data-bag-a="money" data-sid="${p.sid}">ให้/หัก</button></div>`;
    if (can("items")) h += `<div class="row"><select id="bag-item-id">${itemOptions()}</select><input id="bag-item-qty" type="number" value="1" style="width:70px"><button class="btn" data-bag-a="item" data-sid="${p.sid}">ให้/หัก</button></div>`;
    return h;
  }
  function drawBagView() {
    let m = $("bag-view");
    if (!viewedBag) { if (m) m.remove(); return; }
    if (!m) { m = document.createElement("div"); m.id = "bag-view"; m.className = "pkbv-back"; document.body.appendChild(m); }
    const d = viewedBag;
    const count = (fn) => d.items.filter(fn).length;
    const tabs = [["all", `ทั้งหมด (${d.items.length})`], ["fav", `⭐ (${count((x) => x.fav)})`]];
    for (const c of d.categories || []) { const n = count((x) => x.category === c.id); if (n) tabs.push([c.id, `${c.icon || ""} ${c.label} (${n})`]); }
    if (!tabs.some((t) => t[0] === bagCat)) bagCat = "all";
    const list = d.items.filter((x) => bagCat === "all" || (bagCat === "fav" ? x.fav : x.category === bagCat));
    const ratio = Math.min(1, d.weight / Math.max(1, d.maxWeight));
    const sel = d.items.find((x) => x.id === bagSel);
    const ic = (it, size) => (it.image ? `<img class="pic" src="${esc(U(it.image))}" data-fb="${esc(it.icon || "📦")}" style="width:${size}px;height:${size}px">` : `<div class="icon" style="font-size:${Math.round(size * .7)}px">${esc(it.icon || "📦")}</div>`);
    m.innerHTML = `<div class="pkbv">
      <div class="pkbv-hd"><span class="idchip">ID ${String(d.sid).padStart(3, "0")}</span><b class="nm">${esc(d.name)}</b>
        <div class="wt"><div class="wt-top"><span>⚖️ น้ำหนัก</span><b>${d.weight} / ${d.maxWeight}</b></div><div class="wbar"><i style="width:${ratio * 100}%;background:${ratio >= .9 ? "#f87171" : ratio >= .7 ? "#facc15" : "#4ade80"}"></i></div></div>
        <span class="chip">💰 ${d.money} ${esc(d.currency)}</span><span class="ro">ดูอย่างเดียว</span><button class="x" data-bag-viewclose="1">&times;</button></div>
      <div class="pkbv-body"><div class="pkbv-left">
        <div class="pkbv-cats">${tabs.map(([id, label]) => `<button class="pill ${id === bagCat ? "on" : ""}" data-bag-viewcat="${esc(id)}">${esc(label)}</button>`).join("")}</div>
        <div class="pkbv-grid">${list.map((it) => `<div class="pkbv-slot ${it.id === bagSel ? "sel" : ""}" data-bag-vitem="${esc(it.id)}">${it.fav ? `<span class="fav">⭐</span>` : ""}${it.hot >= 0 ? `<span class="hk">${it.hot + 1}</span>` : ""}${ic(it, 52)}<span class="q">${it.count}</span></div>`).join("") || `<div class="muted" style="grid-column:1/-1;padding:20px;text-align:center">${bagCat === "all" ? "กระเป๋าว่างเปล่า" : "ไม่มีของในหมวดนี้"}</div>`}</div></div>
        <aside class="pkbv-det">${sel ? `<div class="big">${ic(sel, 96)}</div><h2>${esc(sel.label)}</h2>${sel.desc ? `<div class="desc">${esc(sel.desc)}</div>` : ""}
          <div class="kv"><span>จำนวน</span><span>${sel.count} / ${sel.max}</span><span>น้ำหนัก</span><span>${sel.weight} ต่อชิ้น (รวม ${sel.weight * sel.count})</span>
          <span>รหัส</span><span>${esc(sel.id)}</span>${(sel.cmds || []).length ? `<span>คลิกขวา</span><span>${sel.cmds.map((c) => esc(c.name)).join(" · ")}</span>` : ""}</div>`
          : `<div class="muted">ชี้ที่ไอเท็มเพื่อดูรายละเอียด</div>`}
          <div class="muted foot">ให้หรือหักเงิน/ไอเท็ม ใช้ปุ่มในแผงผู้เล่นเหมือนเดิม</div></aside></div></div>`;
  }
  document.addEventListener("mouseover", (e) => {
    const s = e.target.closest && e.target.closest("[data-bag-vitem]");
    if (s && viewedBag && s.dataset.bagVitem !== bagSel) { bagSel = s.dataset.bagVitem; drawBagView(); }
  });
  document.addEventListener("click", (e) => {
    if (!viewedBag) return;
    if (e.target.closest("[data-bag-viewclose]") || e.target.id === "bag-view") { viewedBag = null; drawBagView(); return; }
    const t = e.target.closest("[data-bag-viewcat]");
    if (t) { bagCat = t.dataset.bagViewcat; drawBagView(); }
  });

  // =====================================================================
  // ลากการ์ดไอเท็มข้ามหมวด (ใช้เมาส์ธรรมดา ไม่พึ่ง drag&drop ของเบราว์เซอร์)
  // =====================================================================
  let drag = null;
  document.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const c = e.target.closest && e.target.closest("[data-bag-card]");
    if (!c) return;
    e.preventDefault();
    drag = { id: c.dataset.bagCard, el: c, x: e.clientX, y: e.clientY, ghost: null, zone: null };
  });
  document.addEventListener("mousemove", (e) => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.ghost = drag.el.cloneNode(true);
      drag.ghost.className = "icard ghost";
      document.body.appendChild(drag.ghost);
      drag.el.classList.add("dragging");
    }
    drag.ghost.style.left = `${e.clientX + 8}px`;
    drag.ghost.style.top = `${e.clientY + 8}px`;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const z = under && under.closest("[data-bag-zone]");
    if (drag.zone && drag.zone !== z) drag.zone.classList.remove("over");
    drag.zone = z;
    if (z) z.classList.add("over");
  });
  document.addEventListener("mouseup", () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.ghost) {
      d.ghost.remove();
      d.el.classList.remove("dragging");
      if (d.zone) {
        d.zone.classList.remove("over");
        const to = d.zone.dataset.bagZone;
        const it = B().catalog[d.id];
        if (it && it.category !== to) { it.category = to; A.render(); act("itemMove", { id: d.id, category: to }); }
      }
      return;
    }
    openItem(d.id);   // ไม่ได้ลาก = คลิก -> ไปหน้าตั้งค่าไอเท็ม
  });

  // =====================================================================
  // ปุ่ม / ช่องกรอก
  // =====================================================================
  async function onClick(e, b, d) {
    if (picker && e.target.closest("[data-bag-pick-close]")) { picker = null; drawPicker(); return true; }
    if (!Object.keys(d).some((k) => k.startsWith("bag"))) return false;
    if (d.confirm && !(await A.confirm(d.confirm))) return true;

    // ---- ร้านค้า ----
    if (d.bagEditshop) { shopDraft = clone(B().shops.find((x) => x.id === d.bagEditshop)); A.render(); return true; }
    if (d.bagShopback) { shopDraft = null; A.render(); return true; }
    if (d.bagShopbuild) {
      if (typeof A.miniPlay !== "function") { A.toast("ต้องใช้ Portkey_Admin v1.4.0 ขึ้นไป", false); return true; }
      const move = d.bagShopbuild === "move";
      const name = move ? shopDraft.name : val("bag-new-shop-name").trim() || "ร้านค้า";
      act("shopBuild", move ? { mode: "move", id: shopDraft.id } : { mode: "create", name, npc: npcValue("bag-new-shop-npc") });
      const k = (A.S.settings && A.S.settings.buildKeys) || {};
      const kl = A.keyLabel || ((x) => x);
      A.miniPlay({ persistent: true, title: move ? "🏪 กำลังย้ายร้าน" : "🏪 กำลังสร้างร้าน", label: name, info: "เงา NPC อยู่ตรงหน้า เดินไปจุดที่ต้องการ",
        lines: [[kl(k.add || "num0"), move ? "ย้ายมาตรงเงา" : "สร้างร้านตรงเงา"], [`${kl(k.rotL || "num4")} / ${kl(k.rotR || "num6")}`, "หมุน NPC"]],
        onStop: () => act("buildStop", {}) });
      return true;
    }
    if (d.bagAddline) { const first = Object.keys(B().catalog)[0]; if (!first) { A.toast("ยังไม่มีไอเท็ม สร้างที่แท็บ 📦 ไอเท็ม ก่อน", false); return true; } shopDraft.stock.push({ itemId: first, price: 10, limited: false, qty: 0 }); A.render(); return true; }
    if (d.bagAddbl) { const used = new Set((shopDraft.buyback || []).map((x) => x.itemId)); const first = Object.keys(B().catalog).find((id) => !used.has(id)); if (!first) { A.toast(Object.keys(B().catalog).length ? "รับซื้อครบทุกไอเท็มแล้ว" : "ยังไม่มีไอเท็ม สร้างที่แท็บ 📦 ไอเท็ม ก่อน", false); return true; } (shopDraft.buyback = shopDraft.buyback || []).push({ itemId: first, price: 5, dayLimit: 0 }); A.render(); return true; }
    if (d.bagDelbl) { shopDraft.buyback.splice(Number(d.bagDelbl), 1); A.render(); return true; }
    if (d.bagDelline) { shopDraft.stock.splice(Number(d.bagDelline), 1); A.render(); return true; }
    if (d.bagSaveshop) { reloadShop = true; act("shopEdit", { id: shopDraft.id, name: val("bag-shop-name"), signCfg: shopDraft.sign, npc: npcValue("bag-shop-npc"), stock: shopDraft.stock, buyback: shopDraft.buyback || [], moveHere: d.bagSaveshop === "move" }); return true; }
    if (d.bagSgstyle && shopDraft) { shopDraft.sign.style = d.bagSgstyle; A.render(); return true; }
    if (d.bagRestock) {
      const [sid, itemId] = d.bagRestock.split("|");
      act("shopRestock", { id: sid, itemId, add: Number(val(`bag-rs-${sid}-${itemId}`)) });
      return true;
    }
    if (d.bagPick) {
      const [obj, k] = d.bagPick.split(".");
      const target = obj === "sign" ? shopDraft.sign : itemDraft;
      openPicker(d.cat, target[k], (v) => { target[k] = v; A.render(); });
      return true;
    }
    if (d.bagClear) { const [obj, k] = d.bagClear.split("."); (obj === "sign" ? shopDraft.sign : itemDraft)[k] = ""; A.render(); return true; }

    // ---- หมวด / ไอเท็ม ----
    if (d.bagNewcat) { createDialog("cat"); return true; }
    if (d.bagNewitem) { createDialog("item", d.bagNewitem); return true; }
    if (d.bagOpencat) { openCat(d.bagOpencat); return true; }
    if (d.bagSavecat && catDraft) { act("catSave", { id: catDraft.id, label: catDraft.label, icon: catDraft.icon, pos: Number(catDraft.pos), cmds: catDraft.cmds }); return true; }
    if (d.bagSaveitem && itemDraft) {
      const x = itemDraft;
      act("itemSave", { id: x.id, label: x.label, icon: x.icon, image: x.image, desc: x.desc, weight: Number(x.weight), maxStack: Number(x.maxStack), cmds: x.cmds });
      return true;
    }
    // คำสั่งคลิกขวา
    const owner = draftOwner();
    if (owner) {
      owner.cmds = owner.cmds || [];
      if (d.bagCmdadd) { owner.cmds.push({ id: `c${Date.now().toString(36)}`, name: "ใช้", effects: [], consume: 1, cooldown: 0, closeBag: true }); editCmd = owner.cmds.length - 1; A.render(); refreshItemPreview(); return true; }
      if (d.bagCmdedit !== undefined) { editCmd = Number(d.bagCmdedit); A.render(); return true; }
      if (d.bagCmdclose) { editCmd = -1; A.render(); return true; }
      if (d.bagCmddel !== undefined) {
        const c = owner.cmds[Number(d.bagCmddel)];
        if (!(await A.confirm(`ลบคำสั่ง "${c.name}"? (ยังไม่บันทึกจนกว่าจะกดบันทึก)`))) return true;
        owner.cmds.splice(Number(d.bagCmddel), 1); editCmd = -1; A.render(); return true;
      }
      if (d.bagCmdmove) {
        const [i, dir] = d.bagCmdmove.split(":").map(Number); const j = i + dir;
        if (j >= 0 && j < owner.cmds.length) { [owner.cmds[i], owner.cmds[j]] = [owner.cmds[j], owner.cmds[i]]; editCmd = -1; A.render(); }
        return true;
      }
      const cmd = owner.cmds[editCmd];
      if (cmd) {
        if (d.bagFxdel !== undefined) { cmd.effects.splice(Number(d.bagFxdel), 1); A.render(); return true; }
        if (d.bagFxmove) {
          const [i, dir] = d.bagFxmove.split(":").map(Number); const j = i + dir;
          if (j >= 0 && j < cmd.effects.length) { [cmd.effects[i], cmd.effects[j]] = [cmd.effects[j], cmd.effects[i]]; A.render(); }
          return true;
        }
        if (d.bagTryfx !== undefined) { const fx = cmd.effects[Number(d.bagTryfx)]; tryAnim(fx); return true; }
        if (d.bagTrycmd) { const fx = cmd.effects.find((x) => x.type === "anim"); if (!fx) A.toast("คำสั่งนี้ไม่มีท่าทางให้ลอง", false); else tryAnim(fx); return true; }
      }
    }

    // ---- คลัง ----
    if (d.bagLibmode) { const k = A.sub(TAB_LIB); lib.mode[k] = d.bagLibmode; lib.cat[k] = ""; lib.adding = ""; lib.editing = ""; if (d.bagLibmode === "game") lib.res[k] = null; A.render(); return true; }
    if (d.bagLibcat !== undefined) { const k = A.sub(TAB_LIB); lib.cat[k] = d.bagLibcat; if (lib.mode[k] === "game") lib.res[k] = null; A.render(); return true; }
    if (d.bagLibpage) { const k = A.sub(TAB_LIB); const r = lib.res[k]; if (r) libSearch(k, Math.max(0, r.offset + Number(d.bagLibpage))); return true; }
    if (d.bagTry) {
      const k = A.sub(TAB_LIB);
      const seconds = k === "props" ? 8 : 10;
      act("preview", k === "props" ? { prop: d.bagTry, seconds } : { clips: [d.bagTry], seconds });
      showPreview(d.name || d.bagTry, seconds);
      return true;
    }
    if (d.bagLibadd !== undefined) { lib.adding = d.bagLibadd; updateLibList(A.sub(TAB_LIB)); const n = $("bag-la-name"); if (n) n.focus(); return true; }
    if (d.bagLibaddok) {
      const name = val("bag-la-name").trim();
      if (!name) { A.toast("ตั้งชื่อก่อนบันทึก", false); return true; }
      act("libAdd", { kind: A.sub(TAB_LIB), path: d.bagLibaddok, name, cat: d.cat });
      lib.adding = ""; return true;
    }
    if (d.bagLibaddpath) {
      const p = val("bag-lib-path").trim(), name = val("bag-lib-name").trim();
      if (!p.startsWith("/Game/")) { A.toast("พาธต้องขึ้นต้นด้วย /Game/", false); return true; }
      if (!name) { A.toast("ตั้งชื่อก่อนเพิ่ม", false); return true; }
      act("libAdd", { kind: d.bagLibaddpath, path: p, name });
      return true;
    }
    if (d.bagLibedit !== undefined) { lib.editing = d.bagLibedit; updateLibList(A.sub(TAB_LIB)); return true; }
    if (d.bagLibsave) { act("libSave", { kind: A.sub(TAB_LIB), id: d.bagLibsave, name: val("bag-le-name"), cat: val("bag-le-cat") }); lib.editing = ""; return true; }
    if (d.bagImgcat) { imgCat = d.bagImgcat; A.render(); return true; }
    if (d.bagSaveimg) { const el = document.querySelector(`[data-bag-imgname="${CSS.escape(d.bagSaveimg)}"]`); act("imageRename", { path: d.bagSaveimg, name: el ? el.value : "" }); return true; }

    const a = d.bagA;
    if (!a) return false;
    const sid = Number(d.sid);
    switch (a) {
      case "viewBag": bagSel = ""; bagCat = "all"; act(a, { sid }); break;
      case "money": act(a, { sid, amount: Number(val("bag-money-amt")) }); break;
      case "item": act(a, { sid, itemId: val("bag-item-id"), qty: Number(val("bag-item-qty")) }); break;
      case "shopCreate": act(a, { name: val("bag-new-shop-name"), npc: npcValue("bag-new-shop-npc") }); break;
      case "shopDelete": shopDraft = null; act(a, { id: d.id }); break;
      case "catDelete": catDraft = null; catSel = ""; act(a, { id: d.id }); break;
      case "catalogDelete": itemDraft = null; itemSel = ""; act(a, { id: d.id }); break;
      case "libDelete": act(a, { kind: d.kind, id: d.id }); break;
      case "previewStop": lib.previewing = ""; act(a, {}); A.render(); break;
      case "imagesRescan": act(a, {}); break;
      case "settingsSave": {
        const s = B().settings;
        act(a, {
          maxWeight: val("bag-set-maxWeight"), startMoney: val("bag-set-startMoney"), currency: val("bag-set-currency"),
          giveRangeM: val("bag-set-giveRangeM"), shopRangeM: val("bag-set-shopRangeM"), openAnim: $("bag-set-openAnim").checked,
          keys: { bag: val("bag-set-key-bag"), shop: val("bag-set-key-shop"), hot: s.keys.hot.map((_, i) => val(`bag-set-key-hot${i}`)) },
        });
        break;
      }
      default: return false;
    }
    return true;
  }
  function tryAnim(fx) {
    if (!fx || fx.type !== "anim" || (!(fx.clips || []).length && !fx.prop)) { A.toast("เลือกท่าหรือของในมือก่อน", false); return; }
    const seconds = Math.max(1, Number(fx.seconds) || 3);
    act("preview", { clips: fx.clips || [], prop: fx.prop || "", seconds });
    showPreview(libName("anims", (fx.clips || [])[0]) || libName("props", fx.prop), seconds);
  }
  // v1.2.0: ย่อหน้าต่างเหลือแถบชิดขวา ระหว่างลองท่า (ถ้า Portkey_Admin รองรับ)
  function showPreview(label, seconds) {
    if (typeof A.miniPlay === "function") {
      lib.previewing = "";
      A.miniPlay({ label, seconds, onStop: () => act("previewStop", {}) });
    } else { lib.previewing = label; A.render(); }
  }

  // แก้ค่าในร่าง (ไม่วาดหน้าใหม่ระหว่างพิมพ์)
  function setDraftField(el) {
    const owner = draftOwner();
    if (el.dataset.bagCd !== undefined && catDraft) { catDraft[el.dataset.bagCd] = el.value; return; }
    if (el.dataset.bagIt !== undefined && itemDraft) { itemDraft[el.dataset.bagIt] = el.value; refreshItemPreview(); return; }
    const cmd = owner && owner.cmds && owner.cmds[editCmd];
    if (!cmd) return;
    if (el.dataset.bagCf !== undefined) {
      const k = el.dataset.bagCf;
      cmd[k] = k === "closeBag" ? el.checked : k === "name" ? el.value : Math.max(0, Math.trunc(Number(el.value) || 0));
      refreshItemPreview();
      return;
    }
    if (el.dataset.bagEf !== undefined) {
      const [i, k] = el.dataset.bagEf.split(":");
      const fx = cmd.effects[Number(i)]; if (!fx) return;
      if (k === "clip") fx.clips = el.value ? [el.value] : [];
      else if (el.type === "checkbox") fx[k] = el.checked;
      else if (["seconds", "amount", "qty"].includes(k) || el.type === "number") fx[k] = Number(el.value);
      else fx[k] = el.value;
    }
  }
  function onInput(e) {
    const el = e.target;
    if (AC[el.id]) { acState.hl = 0; acShow(el); return; }
    if (el.id === "bag-lq") {
      const k = el.dataset.kind; lib.q[k] = el.value;
      if (lib.mode[k] === "mine") updateLibList(k);
      else { clearTimeout(libTimer); libTimer = setTimeout(() => libSearch(k), 300); }
      return;
    }
    if (el.dataset.bagSg && shopDraft) {
      const k = el.dataset.bagSg;
      shopDraft.sign[k] = el.type === "checkbox" ? el.checked : (k === "height" ? Number(el.value) : el.value);
      refreshSignPreview();
    }
    if (el.id === "bag-shop-name" && shopDraft) shopDraft.name = el.value;
    if (el.id === "bag-shop-npc-custom" && shopDraft) shopDraft.npc = el.value.trim();
    setDraftField(el);
  }
  function onChange(e) {
    const el = e.target;
    if (el.dataset.bagBl && shopDraft) {
      const [i, k] = el.dataset.bagBl.split(":");
      shopDraft.buyback[Number(i)][k] = k === "itemId" ? el.value : Math.max(0, Number(el.value) || 0);
      if (k === "itemId") A.render();
    }
    if (el.dataset.bagSl && shopDraft) {
      const [i, k] = el.dataset.bagSl.split(":");
      shopDraft.stock[Number(i)][k] = el.type === "checkbox" ? el.checked : (k === "itemId" ? el.value : Number(el.value));
      if (k === "limited" || k === "itemId") A.render();
    }
    if (el.dataset.bagSg === "overlay" && shopDraft) { shopDraft.sign.overlay = el.checked; refreshSignPreview(); }
    if (el.dataset.bagNpc) { const c = $(el.dataset.bagNpc + "-custom"); if (c) c.style.display = el.value === "__custom" ? "" : "none"; if (el.id === "bag-shop-npc" && shopDraft && el.value !== "__custom") shopDraft.npc = el.value; }
    if (el.dataset.bagAddfx !== undefined && el.value) {
      const owner = draftOwner(); const cmd = owner && owner.cmds && owner.cmds[editCmd];
      if (cmd) { cmd.effects.push(newEffect(el.value)); blurActive(); A.render(); }
      return;
    }
    setDraftField(el);
    if (el.tagName === "SELECT" || el.type === "checkbox") refreshItemPreview();
  }
  function onKeyDown(e) { acKey(e); }

  // ข้อมูลใหม่จากเซิร์ฟ
  function onData() {
    if (!B()) return;
    if (shopDraft) {
      const s = B().shops.find((x) => x.id === shopDraft.id);
      if (!s) shopDraft = null; else if (reloadShop) shopDraft = clone(s);
      reloadShop = false;
    }
    if (pendingOpenCat && catOf(pendingOpenCat)) { const id = pendingOpenCat; pendingOpenCat = ""; setTimeout(() => openCat(id), 0); }
    if (pendingOpenItem && B().catalog[pendingOpenItem]) { const id = pendingOpenItem; pendingOpenItem = ""; setTimeout(() => openItem(id), 0); }
    if (catDraft && !catOf(catDraft.id)) catDraft = null;
    if (itemDraft && !B().catalog[itemDraft.id]) itemDraft = null;
    // ไอเท็มถูกย้ายหมวดจากหน้าจัดหมวดหมู่ -> ให้ร่างรู้หมวดใหม่
    if (itemDraft && B().catalog[itemDraft.id]) itemDraft.category = B().catalog[itemDraft.id].category;
    if (picker) drawPicker();
  }
  function onEvent(name, data) {
    if (name === "bag.view") { viewedBag = data; drawBagView(); }
    if (name === "bag.lib" && data) {
      lib.res[data.kind] = data;
      lib.pending[data.kind] = false;
      updateLibList(data.kind);
    }
  }

  // ---------------- ลงทะเบียนกับเมนู F6 ----------------
  function register() {
    const has = (...k) => !!B() && k.some((x) => P(x));
    A.registerExt({
      id: "bag",
      tabs: [
        { id: TAB_SHOP, label: "🏪 ร้านค้า", show: () => has("shopManage", "restock"), subs: [
          { id: "shops", label: "🏪 ร้านค้า", show: () => has("shopManage", "restock"), render: shopsPage },
          { id: "stock", label: "📦 เติมสต็อก", show: () => has("restock"), render: stockPage },
        ] },
        { id: TAB_ITEMS, label: "📦 ไอเท็ม", show: () => has("catalog"), subs: [
          { id: "cat", label: "🗂️ ตั้งค่าหมวด", show: () => has("catalog"), render: catPage },
          { id: "sort", label: "🧩 จัดหมวดหมู่", show: () => has("catalog"), render: sortPage },
          { id: "item", label: "🔧 ตั้งค่าไอเท็ม", show: () => has("catalog"), render: itemPage },
        ] },
        { id: TAB_LIB, label: "📚 คลัง", show: () => has("library", "catalog", "images", "shopManage"), subs: [
          { id: "anims", label: "🎬 ท่าทาง", show: () => has("library", "catalog"), render: () => libPage("anims") },
          { id: "props", label: "✋ ของในมือ", show: () => has("library", "catalog"), render: () => libPage("props") },
          { id: "img", label: "🖼️ รูป", show: () => has("images", "catalog", "shopManage"), render: imagesPage },
        ] },
      ],
      subs: { settings: [{ id: "bag", label: "🎒 กระเป๋าและร้าน", show: () => has("bagSettings"), render: settingsPage }] },
      logTypes: ["money", "item", "give", "buy", "sell", "use", "drop", "viewBag", "shop", "restock", "catalog", "category", "library", "images"],
      playerPanel, onClick, onInput, onChange, onKeyDown, onData, onEvent,
      onPickPlayer() { viewedBag = null; drawBagView(); },
      afterRender(tab, sub) {
        // เข้าโหมดค้นจากไฟล์เกมครั้งแรก -> ค้นให้เลย
        if (tab === TAB_LIB && (sub === "anims" || sub === "props") && lib.mode[sub] === "game" && !lib.res[sub] && !lib.pending[sub]) libSearch(sub);
      },
    });
    window.PKBagExt = true;   // ให้ส่วนขยายอื่น (เช่น ฟาร์ม) รู้ว่าแท็บของกระเป๋าลงทะเบียนแล้ว
  }
  // โหลดตัววาดป้ายก่อน แล้วค่อยลงทะเบียน
  const sc = document.createElement("script");
  sc.src = BASE + "signs-render.js";
  sc.onload = register;
  sc.onerror = register;
  document.head.appendChild(sc);
})();
