// =====================================================================
// Portkey_Bag: ส่วนขยายเมนู F6 (โหลดเข้าไปในหน้าเมนูของ Portkey_Admin)  v1.3.0
// (v2.1.0 ร้านค้าย้ายไปหน้า 🏪 ร้านค้า ของ Portkey_Shop)
// แท็บ 📦 ไอเท็ม    : ตั้งค่าหมวด / จัดหมวดหมู่ / ตั้งค่าไอเท็ม (คำสั่งคลิกขวา)
// แท็บ 📚 คลัง      : ท่าทาง / ของในมือ / รูป / 🌐 รูปจากเว็บ (v1.8.0) · v1.9.0 ▶ ไล่ดูในจอเกม ← → ↑ · ติ๊กหลายรูปตั้งชื่อ/ลบ · ลบไอเท็มหลายชิ้น
// ⚙️ ตั้งค่า > 🎒 กระเป๋าและร้าน  + ปุ่ม ดูกระเป๋า / เงิน / ไอเท็ม ในแท็บผู้เล่น
// ทุกคำสั่งส่งเป็น "bag.xxx" ให้เซิร์ฟเวอร์ Portkey_Bag ตรวจสิทธิ์อีกครั้ง
// =====================================================================
(() => {
  const BASE = "/Portkey_Bag/ui/";
  const A = window.PKBagAdmin || window.PKAdmin;   // v2.3.1 ไม่ใช้ของหน้าฟาร์มที่อาจโหลดทับ
  const esc = A.esc, $ = A.$, val = A.val, P = A.P;
  const B = () => (A.S && A.S.ext && A.S.ext.bag) || null;
  const act = (type, data) => A.act(`bag.${type}`, data);
  // พาธรูปของ Portkey_Bag · v1.8.0 รูปจากเว็บที่เพิ่งเข้าคลัง (ยังไม่ ensure) แสดงจากเว็บไปก่อน
  const U = (p) => {
    if (!p || /^(https?:|fw:|\/|data:)/.test(p)) return p;
    const b = B(), w = b && b.webImg && b.webImg[p];
    if (w && (b.images || []).some((x) => x.path === p && x.isNew)) return (b.webBase || WEB) + w;
    return BASE + p;
  };
  window.PKBagImg = U;   // v1.9.1 ให้ส่วนขยายอื่นในเมนู (เช่น ฟาร์ม) แสดงรูปแบบเดียวกับกระเป๋า (รูปใหม่ที่ยังไม่ ensure ก็เห็น)
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const TAB_ITEMS = "bag-items", TAB_LIB = "bag-lib";
  const WEB = "https://cdn.tools.deniz.cyou/";
  // v1.8.1 หน้าเมนูในเกมเปิดรูปจากเว็บตรง ๆ ไม่ขึ้น (fetch ได้ แต่ <img src=เว็บ> ไม่ได้)
  // → ดึงรูปด้วย fetch แล้วแปลงเป็นรูปในเครื่อง (blob/data URL) ค่อยใส่ให้ <img> · จำไว้ไม่โหลดซ้ำ · โหลดพร้อมกันทีละ 6
  const PIX = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  const wCache = new Map(), wWait = [], wHold = new Map(); let wRun = 0;
  const wimg = (rel) => { const c = wCache.get(rel); return typeof c === "string" ? `src="${esc(c)}"` : `src="${PIX}" data-wsrc="${esc(rel)}"`; };
  function wBlobUrl(blob) {
    if (window.URL && URL.createObjectURL) { try { return Promise.resolve(URL.createObjectURL(blob)); } catch { /* ใช้แบบอ่านไฟล์แทน */ } }
    return new Promise((ok, bad) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = bad; fr.readAsDataURL(blob); });
  }
  function wPump() {
    while (wRun < 6 && wWait.length) {
      const rel = wWait.shift(); wRun++;
      fetch(WEB + rel).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(wBlobUrl)
        .then((u) => { wCache.set(rel, u); (wHold.get(rel) || []).forEach((im) => { im.src = u; im.removeAttribute("data-wsrc"); }); })
        .catch(() => { wCache.set(rel, false); })
        .finally(() => { wHold.delete(rel); wRun--; wPump(); });
    }
  }
  function wLoad(im, rel) {
    const c = wCache.get(rel);
    if (typeof c === "string") { im.src = c; im.removeAttribute("data-wsrc"); return; }
    if (c === false) return;
    if (!wHold.has(rel)) { wHold.set(rel, []); wWait.push(rel); }
    wHold.get(rel).push(im); wPump();
  }
  const wIO = typeof IntersectionObserver === "function" ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { wIO.unobserve(e.target); wLoad(e.target, e.target.getAttribute("data-wsrc")); } }), { rootMargin: "300px" }) : null;
  function wScan(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll("img[data-wsrc]").forEach((im) => { if (im._w) return; im._w = 1; const rel = im.getAttribute("data-wsrc"); if (wIO) wIO.observe(im); else wLoad(im, rel); });
    // รูปที่ชี้ไปเว็บตรง ๆ (เช่น รูปที่เพิ่งเพิ่มเข้าคลังแต่ยังไม่ ensure)
    root.querySelectorAll(`img[src^="${WEB}"]`).forEach((im) => { const rel = im.getAttribute("src").slice(WEB.length); im.src = PIX; wLoad(im, rel); });
  }
  if (typeof MutationObserver === "function" && document.body) new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { wScan(n); if (n.tagName === "IMG" && n.parentNode) wScan(n.parentNode); } }))).observe(document.body, { childList: true, subtree: true });

  // ---------------- สถานะของหน้า ----------------
  let imgCat = "items", picker = null, viewedBag = null, bagSel = "", bagCat = "all";
  let starter = null;                     // v2.21.0 ร่างของที่ผู้เล่นใหม่ได้รับ (null = ใช้ค่าจากเซิร์ฟ)
  let catSel = "", catDraft = null, itemSel = "", itemDraft = null;
  let editCmd = -1;                       // คำสั่งที่กางแก้อยู่ (ลำดับในร่าง)
  let pendingOpenItem = "", pendingOpenCat = "";
  const lib = { mode: { anims: "mine", props: "mine" }, q: { anims: "", props: "" }, cat: { anims: "", props: "" }, res: { anims: null, props: null }, pending: { anims: false, props: false }, adding: "", editing: "", previewing: "", browseAfter: false,
    f: { anims: [], props: ["hold"] }, check: { anims: "", props: "" }, mark: null, paste: { anims: "", props: "" }, pasteName: { anims: "", props: "" } };   // v2.20.0 ปุ่มกรอง · กรองตามการยืนยัน · mark = { kind, path, d } กำลังแก้ ✎   // v1.9.0 ท่าถือเริ่มต้นเก็บที่เซิร์ฟ (B().holdPose)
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
  // v1.9.1 รหัสถัดไปของคำนำหน้า: ต่อจากตัวนับที่เซิร์ฟจำไว้ หรือเลขสูงสุดที่มีอยู่ (ไม่เอาเลขที่ลบไปกลับมาใช้)
  function nextId(px) {
    const rx = new RegExp(`^${px}_(\\d{1,6})$`);
    let n = ((B().idCount || {})[px]) || 0;
    for (const id of [...Object.keys(B().catalog), ...(B().goneIds || [])]) { const m = rx.exec(id); if (m) n = Math.max(n, Number(m[1])); }
    return `${px}_${String(n + 1).padStart(3, "0")}`;
  }
  const itemOptions = (sel) => Object.entries(B().catalog).map(([id, it]) => `<option value="${esc(id)}" ${id === sel ? "selected" : ""}>${esc(it.icon || "")} ${esc(it.label)} (${esc(id)})</option>`).join("");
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
    const px = kind === "cat" ? "" : (catOf(catId) || {}).prefix || "";
    m.innerHTML = `<div class="box"><b style="color:var(--gold)">${title}</b>
      <div class="col"><label>รหัส (ภาษาอังกฤษตัวเล็ก ตัวเลข หรือ _ )</label><input id="bag-dlg-id" placeholder="${kind === "cat" ? "potion" : "pumpkin_juice"}" value="${px ? esc(nextId(px)) : ""}" autocomplete="off"></div>
      ${kind === "cat" ? `<div class="col"><label>ชื่อที่แสดง</label><input id="bag-dlg-name" placeholder="ยา" autocomplete="off"></div>` : `<div class="muted">${px ? `รันเลขต่อจากเลขล่าสุดของหมวดนี้ (${esc(px)}_…) · ` : "ตั้งคำนำหน้ารหัสของหมวดได้ที่ 🗂️ ตั้งค่าหมวด จะรันเลขให้เอง · "}ชื่อไปตั้งในหน้าตั้งค่าไอเท็ม (ยังไม่ตั้ง = แสดงเป็นรหัส)</div>`}
      <div id="bag-dlg-warn" class="muted" style="color:var(--te0a84b, #e0a84b)"></div>
      <div id="bag-dlg-err" class="err"></div>
      <div class="row" style="justify-content:flex-end"><button class="btn alt" id="bag-dlg-no">ยกเลิก</button>
        ${kind === "cat" ? `<button class="btn" id="bag-dlg-yes" data-go="1">สร้าง</button>` : `<button class="btn alt" id="bag-dlg-yes">สร้างแล้วจัดต่อ</button><button class="btn" id="bag-dlg-go" data-go="1">สร้างแล้วไปตั้งค่า</button>`}</div></div>`;
    document.body.appendChild(m);
    const idEl = $("bag-dlg-id"); idEl.focus(); idEl.select();
    const errEl = $("bag-dlg-err"), warnEl = $("bag-dlg-warn");
    const warn = () => { const id = idEl.value.trim().toLowerCase(); warnEl.textContent = kind !== "cat" && (B().goneIds || []).includes(id) ? "⚠️ รหัสนี้เคยถูกลบไปแล้ว ถ้าผู้เล่นยังมีของเก่าอยู่ ของนั้นจะกลายเป็นไอเท็มใหม่นี้" : ""; };
    warn();
    m.oninput = () => { errEl.textContent = ""; warn(); };
    const submit = (go) => {
      const id = idEl.value.trim().toLowerCase(), nEl = $("bag-dlg-name"), name = nEl ? nEl.value.trim() : "";
      if (!/^[a-z0-9_]{2,30}$/.test(id)) { errEl.textContent = "รหัสใช้ได้แค่ a-z 0-9 และ _ (2-30 ตัว)"; return; }
      if (kind === "cat" ? catOf(id) : B().catalog[id]) { errEl.textContent = "รหัสนี้มีอยู่แล้ว"; return; }
      if (kind === "cat" && !name) { errEl.textContent = "ใส่ชื่อที่แสดงก่อน"; return; }
      m.remove();
      if (kind === "cat") { pendingOpenCat = id; act("catCreate", { id, label: name }); }
      else { if (go) pendingOpenItem = id; act("itemCreate", { id, category: catId }); }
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

  // ---------------- ตัวอย่างการ์ด ----------------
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
          <div class="col"><label>ลำดับในกระเป๋า</label><select data-bag-cd="pos">${cats().map((_, i) => `<option value="${i + 1}" ${i + 1 === c.pos ? "selected" : ""}>${i + 1}</option>`).join("")}</select></div></div>
        <div class="two"><div class="col"><label>🔢 คำนำหน้ารหัสไอเท็ม (a-z ตัวเลข)</label><input data-bag-cd="prefix" value="${esc(c.prefix || "")}" maxlength="16" placeholder="เช่น plant" autocomplete="off"></div>
          <div class="col"><label>&nbsp;</label><div class="muted">${c.prefix ? `ไอเท็มใหม่ในหมวดนี้จะได้รหัส <b>${esc(nextId(c.prefix))}</b> ถัดไปเรื่อย ๆ` : "ใส่แล้ว กด ➕ เพิ่มไอเท็มในหมวดนี้ รหัสจะรันเลขให้เอง เช่น plant_001, plant_002"} · เลขที่ลบไปจะไม่ถูกนำกลับมาใช้</div></div></div></div>
      <div class="box"><h3>คำสั่งคลิกขวาที่ไอเท็มทุกชิ้นในหมวดนี้ได้</h3>${cmdEditor(c, "cat")}</div>
      <div class="row">${c.id === "other" ? `<span class="muted">หมวด "อื่น ๆ" ลบไม่ได้ (ใช้รับของจากหมวดที่ถูกลบ)</span>` : `<button class="btn bad" data-bag-a="catDelete" data-id="${esc(c.id)}" data-confirm="ลบหมวด ${esc(c.label)}? ของ ${n} ชิ้นในหมวดนี้จะย้ายไปหมวด &quot;อื่น ๆ&quot;">ลบหมวด</button>`}
        <span style="flex:1"></span><button class="btn alt" data-bag-closecat="1">ปิด</button><button class="btn" data-bag-savecat="1">บันทึกหมวด</button></div>`
      : `<div class="box empty-hint"><span class="muted">ค้นหาหมวดด้านบน หรือคลิกที่ช่องค้นหาเพื่อดูหมวดที่แก้ล่าสุด</span>
          <div class="row">${cats().map((x) => `<button class="pill" data-bag-opencat="${esc(x.id)}">${esc(x.icon || "📁")} ${esc(x.label)}</button>`).join("")}</div></div>`}`;
  }

  // v1.9.0 🗑️ ลบไอเท็ม: ปุ่มมุมการ์ด หรือ ☑ เลือกหลายชิ้นแล้วลบทีเดียว
  let sortPick = null;   // Set ของรหัสไอเท็มที่เลือก (null = ไม่ได้อยู่ในโหมดเลือก)
  const sortCats = new Set();   // v2.9.1 หมวดที่เลือกให้โชว์ (ว่าง = ทั้งหมด) · จำไว้จนกว่าจะออกเกม
  function sortPage() {
    const all = Object.entries(B().catalog), ed = P("catalog"), n = sortPick ? sortPick.size : 0;
    for (const id of [...sortCats]) if (!catOf(id)) sortCats.delete(id);   // หมวดที่ถูกลบไปแล้ว
    const shown = cats().filter((c) => !sortCats.size || sortCats.has(c.id));
    const chips = `<div class="sfchips"><button type="button" class="sfchip ${sortCats.size ? "" : "on"}" data-bag-sfilt="">ทั้งหมด</button>${cats().map((c) => `<button type="button" class="sfchip ${sortCats.has(c.id) ? "on" : ""}" data-bag-sfilt="${esc(c.id)}">${esc(c.icon || "📁")} ${esc(c.label)} <span class="muted">${all.filter(([, it]) => it.category === c.id).length}</span></button>`).join("")}</div>`;
    return `<div class="row"><span class="muted" style="flex:1">${sortPick ? "คลิกการ์ดเพื่อเลือก / เลิกเลือก" : "ลากการ์ดไปวางในหมวดที่ต้องการ (บันทึกทันที) · คลิกการ์ดเพื่อตั้งค่าไอเท็มนั้น · กด ➕ เพื่อเพิ่มไอเท็มในหมวด · 🗑️ มุมการ์ด = ลบ"}</span>
        ${ed ? (sortPick ? `<b>เลือก ${n} ชิ้น</b><button class="btn bad" data-bag-sdel="1" ${n ? "" : "disabled"}>🗑️ ลบ ${n} ชิ้น</button><button class="btn alt" data-bag-spick="0">ยกเลิกที่เลือก</button>` : `<button class="btn alt" data-bag-spick="1">☑ เลือกหลายชิ้น</button>`) : ""}</div>
      ${chips}
      <div class="sortgrid">${shown.map((c) => {
        const items = all.filter(([, it]) => it.category === c.id);
        return `<div class="zone" data-bag-zone="${esc(c.id)}"><div class="zhead"><span>${esc(c.icon || "📁")} ${esc(c.label)}</span><span class="muted">${items.length} ชิ้น</span></div>
          <div class="zcards">${items.map(([id, it]) => `<div class="icard ${sortPick && sortPick.has(id) ? "sel" : ""}" data-bag-card="${esc(id)}" title="${esc(id)}">${sortPick ? `<span class="ck">${sortPick.has(id) ? "☑" : "☐"}</span>` : ed ? `<button type="button" class="cdel" data-bag-cdel="${esc(id)}" title="ลบไอเท็มนี้">🗑️</button>` : ""}${thumb(it.image, it.icon, 36)}<span>${esc(it.label)}</span></div>`).join("")}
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
      <div class="box"><div class="row"><h3 style="flex:1">${esc(d.icon || "📦")} <span id="bag-it-title">${esc(d.label || d.id)}</span> <span class="muted" style="font-weight:normal">${esc(d.id)} · หมวด ${esc(c ? c.label : "-")}</span></h3><button class="btn bad" data-bag-cdel="${esc(d.id)}">🗑️ ลบไอเท็มนี้</button></div>
        <div class="three"><div class="col"><label>ชื่อที่แสดง</label><input data-bag-it="label" value="${esc(d.label && d.label !== d.id ? d.label : "")}" maxlength="40" placeholder="ยังไม่ได้ตั้งชื่อ (จะแสดงเป็น ${esc(d.id)})"></div>${f("weight", "น้ำหนักต่อชิ้น (เลขเต็ม · 0 = ไม่นับ)", "number", 'min="0" step="1"')}${f("maxStack", "สแตค (ชิ้น)", "number", 'min="1" step="1"')}</div>
        <div class="two">${f("bagCap", "👜 ความจุกระเป๋าเก็บของ (0 = ไม่ใช่กระเป๋า)", "number", 'min="0" max="10000" step="1"')}<div class="col"><label>&nbsp;</label><span class="muted">มากกว่า 0 = ไอเท็มนี้เป็นกระเป๋า: ผู้เล่นคลิกขวา › 👜 เปิดกระเป๋า แล้วลากของเข้าไปเก็บ (สแตคเป็น 1 ใบ · ของข้างในไม่นับน้ำหนักกระเป๋าหลัก)</span></div></div>
        <div class="two"><div class="col"><label>รูป</label>${pickField("item.image", "items", d.image, d.icon || "📦", true)}</div>
          <div class="col"><label>อีโมจิ (ใช้แทนเมื่อไม่มีรูป)</label><input data-bag-it="icon" value="${esc(d.icon || "")}" maxlength="8"></div></div>
        <div class="col"><label>คำอธิบาย (แสดงตอนชี้ที่ไอเท็ม)</label><textarea data-bag-it="desc" maxlength="400">${esc(d.desc || "")}</textarea></div></div>
      <div class="box"><h3>คำสั่งคลิกขวาของไอเท็มนี้</h3>${cmdEditor(d, "item")}
        ${c && (c.cmds || []).length ? `<div class="muted" style="margin-top:4px">จากหมวด ${esc(c.label)} (แก้ที่หน้าตั้งค่าหมวด)</div>
          ${c.cmds.map((x) => `<div class="cmdrow inherited"><b>${esc(x.name)}</b><span class="muted">${esc(cmdSummary(x))}</span><button class="btn alt" data-bag-opencat="${esc(c.id)}">ไปที่หมวด</button></div>`).join("")}` : ""}</div>
      <div class="box"><h3>👁️ ตัวอย่างที่ผู้เล่นเห็น</h3><div id="bag-item-preview">${itemPreviewHtml(d)}</div></div>
      <div class="row"><span style="flex:1"></span><button class="btn" data-bag-saveitem="1">บันทึกไอเท็ม</button></div>`;
  }

  // ---------------- ตัวแก้คำสั่งคลิกขวา (ใช้ทั้งหมวดและไอเท็ม) ----------------
  const FX = {
    anim: ["🎬", "ท่าทาง + ของในมือ"], eat: ["🍗", "กิน (หลอดอาหาร)"], drink: ["🥤", "ดื่ม (หลอดน้ำ)"], energy: ["⚡", "พลังงาน (หลอดพลังงาน)"],
    heal: ["❤️", "ฮีล (เลือด)"], mana: ["🔮", "มานา"], cure: ["🌿", "แก้พิษ"], give: ["🎁", "ให้ไอเท็ม"], random: ["🎲", "สุ่มรางวัล"],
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
  // v2.2.0 กิน / ดื่ม / มานา: [หน่วย, ต่ำสุด, สูงสุด, ช่องเช็กใน fxReady, resource]
  const NEED_FX = { eat: ["อาหาร", -100, 100, "needs", "rp-needs"], drink: ["น้ำ", -100, 100, "needs", "rp-needs"], energy: ["พลังงาน", -100, 100, "needs", "rp-needs"], mana: ["มานา", -100000, 100000, "mana", "sixski-hud"] };
  // ---------------- v2.17.0 🎲 สุ่มรางวัล (เงิน / ไอเท็ม / ไม่ได้อะไร) ----------------
  const RW_KIND = [["money", "💰 เงิน"], ["item", "🎁 ไอเท็ม"], ["none", "ไม่ได้อะไร"]];
  // ช่องทั้งหมดวาดจากร่างเสมอ (data-keep="no") ไม่ให้เมนูใส่ค่าที่เคยพิมพ์กลับผิดแถวหลังลบแถว
  const rwNew = () => ({ kind: "money", min: 10, max: 50, w: 10 });
  const rwPct = (e, r) => {
    const all = e.pool.reduce((t, x) => t + Math.max(0, Number(x.w) || 0), 0), p = all ? Math.max(0, Number(r.w) || 0) / all * 100 : 0;
    return `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(p < 1 ? 2 : 1).replace(/\.0$/, "")}%`;
  };
  function rwWarn(e) {   // ตั้งไว้มากกว่าที่กระเป๋ารับได้ = ไม่มีใครเปิดได้เลย
    const out = [], n = Math.max(1, Number(e.rounds) || 1);
    if (!e.pool.some((r) => Number(r.w) > 0)) out.push("ยังไม่มีแถวที่มีโอกาสออก");
    for (const r of e.pool) {
      const it = r.kind === "item" && B().catalog[r.itemId]; if (!it) continue;
      const most = Math.max(Number(r.min) || 1, Number(r.max) || 1) * n, cap = Math.max(1, Number(it.maxStack) || 10);
      if (most > cap) out.push(`${it.label || r.itemId} อาจได้ถึง ${most} ชิ้น แต่ผู้เล่นถือได้แค่ ${cap} จะเปิดไม่ได้`);
      else if (most * (Number(it.weight) || 0) > B().settings.maxWeight) out.push(`${it.label || r.itemId} ${most} ชิ้น หนักเกินกระเป๋า จะเปิดไม่ได้`);
    }
    return out.map((x) => `<div class="warnx">⚠ ${esc(x)}</div>`).join("");
  }
  function rwRefresh(e, i) {   // พิมพ์เลขแล้วอัปเดต % กับคำเตือนโดยไม่วาดหน้าใหม่ (ช่องที่พิมพ์อยู่ไม่หลุด)
    e.pool.forEach((r, j) => { const el = document.querySelector(`[data-bag-rwpct="${i}:${j}"]`); if (el) el.textContent = rwPct(e, r); });
    const w = document.querySelector(`[data-bag-rwwarn="${i}"]`); if (w) w.innerHTML = rwWarn(e);
  }
  function rwRow(e, i) {
    e.pool = Array.isArray(e.pool) ? e.pool : [];
    const num = (j, k, v, lo, step) => `<input type="number" data-keep="no" data-bag-rf="${i}:${j}:${k}" value="${esc(v)}" min="${lo}" step="${step || 1}">`;
    const rows = e.pool.map((r, j) => {
      const gone = r.kind === "item" && !B().catalog[r.itemId];
      return `<div class="bagrw-row"><select data-keep="no" data-bag-rf="${i}:${j}:kind">${RW_KIND.map(([k, t]) => `<option value="${k}" ${k === r.kind ? "selected" : ""}>${t}</option>`).join("")}</select>
        <span class="bagrw-it">${r.kind === "item" ? `<select data-keep="no" data-bag-rf="${i}:${j}:itemId">${gone ? `<option value="${esc(r.itemId)}" selected>${esc(r.itemId)} (ไม่มีแล้ว)</option>` : ""}${itemOptions(r.itemId)}</select>` : ""}</span>
        <span class="bagrw-n">${r.kind === "none" ? "" : `${num(j, "min", r.min ?? 1, 1)}<span class="muted">ถึง</span>${num(j, "max", r.max ?? 1, 1)}<span class="muted">${r.kind === "item" ? "ชิ้น" : esc(B().settings.currency)}</span>`}</span>
        <span class="bagrw-w"><span class="muted">โอกาส</span>${num(j, "w", r.w ?? 0, 0, "any")}<b data-bag-rwpct="${i}:${j}">${rwPct(e, r)}</b></span>
        <button class="btn bad mini" data-bag-rwdel="${i}:${j}" title="ลบรางวัลนี้">×</button></div>`;
    }).join("");
    return `<div class="fx bagrw"><div class="bagrw-top"><span class="fxh">🎲 สุ่มรางวัล</span><span class="muted">เปิด 1 ครั้ง สุ่ม</span><input type="number" data-keep="no" data-bag-rf="${i}::rounds" value="${esc(e.rounds ?? 1)}" min="1" max="10"><span class="muted">รอบ (รอบละ 1 แถว)</span><span style="flex:1"></span>
      <button class="btn alt mini" data-bag-fxmove="${i}:-1" title="เลื่อนขึ้น">▲</button><button class="btn alt mini" data-bag-fxmove="${i}:1" title="เลื่อนลง">▼</button>
      <button class="btn bad mini" data-bag-fxdel="${i}" title="ลบผลนี้">×</button></div>
      ${rows}<div data-bag-rwwarn="${i}">${rwWarn(e)}</div>
      ${e.pool.length < 20 ? `<div><button class="btn alt" data-bag-rwadd="${i}">+ เพิ่มรางวัล</button></div>` : ""}</div>`;
  }
  function setPrizeField(cmd, el) {
    const [i, j, k] = el.dataset.bagRf.split(":"), e = cmd.effects[Number(i)]; if (!e || !Array.isArray(e.pool)) return;
    if (k === "rounds") e.rounds = Number(el.value);
    else {
      const r = e.pool[Number(j)]; if (!r) return;
      if (k === "kind") {
        if (r.kind === el.value) return;
        r.kind = el.value;
        if (r.kind === "item") { r.itemId = r.itemId || Object.keys(B().catalog)[0] || ""; r.min = 1; r.max = 1; } else if (r.kind === "money") { r.min = 10; r.max = 50; }
        blurActive(); A.render(); return;
      }
      r[k] = k === "itemId" ? el.value : Number(el.value);
    }
    rwRefresh(e, i);
  }
  function fxRow(e, i) {
    if (e.type === "random") return rwRow(e, i);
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
        <input type="number" data-bag-ef="${i}:seconds" value="${esc(e.seconds ?? 3)}" min="0.5" max="30" step="0.5" style="width:60px" ${e.keep && e.prop ? "disabled" : ""}><span class="muted">วิ</span>
        <label class="muted" title="ถือของติดมือเดินไปไหนก็ได้ จนกดคีย์ X (ไม่ใช้ช่องวินาที)"><input type="checkbox" data-bag-ef="${i}:keep" ${e.keep ? "checked" : ""}> ถือค้างไว้</label>
        ${e.keep ? `<select data-bag-ef="${i}:still" title="ขยับ = หัวและแขนเคลื่อนไหวตามท่า · ค้างนิ่ง = หยุดที่ภาพสุดท้ายของท่า"><option value="">ขยับตามท่า</option><option value="1" ${e.still ? "selected" : ""}>ค้างนิ่ง</option></select>` : ""}
        <button class="btn alt" data-bag-tryfx="${i}">▶ ลอง</button>`;
    } else if (NEED_FX[e.type]) {
      const [unit, lo, hi, ready, who] = NEED_FX[e.type];
      f = `<span class="muted">+</span><input type="number" data-bag-ef="${i}:amount" value="${esc(e.amount ?? 20)}" min="${lo}" max="${hi}" step="1" style="width:80px"><span class="muted">${unit} (ติดลบ = ลด)</span>`
        + (B().fxReady && !B().fxReady[ready] ? `<span class="warnx">⚠ ${who} ยังไม่ได้เปิด หลอดจะไม่ขยับ</span>` : "");
    } else if (e.type === "cure") {   // v2.18.0
      f = `<span class="muted">ถอนพิษจากหีบต้องคำสาป</span>` + (B().fxReady && B().fxReady.cure === false ? `<span class="warnx">⚠ Portkey_Treasure ยังไม่ได้เปิด แก้พิษไม่ได้</span>` : "");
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
        <div class="row"><select data-keep="no" data-bag-addfx="1"><option value="">+ เพิ่มผล…</option>${Object.entries(fxDefs()).map(([k, v]) => `<option value="${esc(k)}">${esc(v[0])} ${esc(v[1])}</option>`).join("")}</select></div>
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
    return { anim: { type, clips: [], prop: "", seconds: 3 }, eat: { type, amount: 20 }, drink: { type, amount: 20 }, energy: { type, amount: 20 }, cure: { type }, mana: { type, amount: 20 }, heal: { type, amount: 100 }, give: { type, itemId: firstItem, qty: 1 },
      money: { type, amount: 50 }, random: { type, rounds: 1, pool: [rwNew()] }, msg: { type, text: "", mode: "chat" }, warp: { type, warp: (B().warps || [])[0] || "" } }[type];
  }

  // =====================================================================
  // แท็บคลัง: ท่าทาง / ของในมือ / รูป
  // =====================================================================
  const KIND_TXT = { anims: { one: "ท่า", play: "กำลังเล่นท่า", ph: "ค้นหา เช่น ดื่ม นั่ง เต้น drink, laugh" }, props: { one: "ของ", play: "กำลังถือ", ph: "ค้นหา เช่น แก้ว ตะกร้า หนังสือ potion" } };
  // ---------------- v2.20.0 บัญชีท่า / ของในมือ: ป้าย ปุ่มกรอง ปุ่มยืนยัน ----------------
  const B_TXT = { stand: "🧍 ยืน", sit: "🪑 นั่ง", crouch: "🧎 ย่อ", lie: "🛌 นอน" };
  const F_ANIM = [["stand", "🧍 ยืน"], ["sit", "🪑 นั่ง"], ["crouch", "🧎 ย่อ"], ["lie", "🛌 นอน"], 0, ["empty", "🖐️ มือเปล่า"], ["own", "🥤 มีของ"], 0, ["up_r", "ยกมือขวา"], ["up_l", "ยกมือซ้าย"], ["front", "ยื่นหน้า"], ["point", "👉 ชี้นิ้ว"], 0, ["still", "นิ่ง"], ["move", "ขยับ"], ["loop", "🔁 วนเนียน"]];
  const BAD_TXT = { play: "เล่นไม่ได้", sunk: "จมดิน", tpose: "กางแขนค้าง", crash: "ทำเกมเด้ง", layer: "ท่าซ้อน เล่นเดี่ยวไม่ได้", mark: "ใช้ไม่ได้" };
  const V_PROP = { ok: "ถือได้", big: "ใหญ่ไป", no: "ไม่ใช่ของถือ" };
  const rowName = (x) => x.th || x.name;
  const REST_CAT = "🧱 ของอื่นในเกม";
  const catsOf = (kind) => ((B().gameCats || {})[kind] || []).filter((c) => !(kind === "props" && c === REST_CAT && lib.f.props.includes("hold")));
  const libFindNow = (kind) => ({ q: lib.q[kind], cat: lib.cat[kind], f: lib.f[kind], check: lib.check[kind] });
  function libTags(kind, x) {
    const t = (txt, cls, tip) => `<span class="ptag ${cls || ""}"${tip ? ` title="${esc(tip)}"` : ""}>${esc(txt)}</span>`;
    const who = x.by ? `ยืนยันโดย ${x.by}` : "";
    if (kind === "props") return x.v ? t(`${x.v === "ok" ? "✔" : "✖"} ${V_PROP[x.v]}`, x.v === "ok" ? "gold" : "bad", who) : t(x.hold ? "น่าจะถือได้?" : "ยังไม่รู้ว่าถือได้ไหม", "dim");
    if (x.scan === undefined) return "";
    const out = [], st = (g) => (x.v === "ok" ? "gold" : g ? "dim" : "");
    if (x.bad) out.push(t(`✖ ${BAD_TXT[x.bad] || "ใช้ไม่ได้"}`, "bad", x.v === "bad" ? who : ""));
    if (x.b) out.push(t(`${B_TXT[x.b] || x.b}${x.bGuess ? "?" : ""}`, st(x.bGuess), who));
    out.push(t(`${x.own ? "🥤 มีของ" : "🖐️ มือเปล่า"}${x.ownGuess ? "?" : ""}`, x.ownGuess ? "dim" : "gold", x.ownGuess ? "เดาจากชื่อท่า" : x.from ? "ได้คำตอบจากท่าในชุดเดียวกัน" : who));
    if (x.prop) out.push(t(`คู่กับ ${propName(x.prop)}`, "gold"));
    if (!x.scan) { out.push(t("ยังไม่สแกน", "dim")); return out.join(""); }
    if (!x.r) return out.join("");
    if (x.r.includes("u")) out.push(t("ยกมือขวา")); if (x.l.includes("u")) out.push(t("ยกมือซ้าย"));
    if (x.point && x.point.length) out.push(t(x.finger ? "👉 ชี้นิ้ว" : "👉 แขนชี้", "", `ค้างได้ที่ภาพ${x.point.includes("first") ? "แรก" : "สุดท้าย"}`));
    else if ((x.r + x.l).includes("f")) out.push(t("ยื่นหน้า"));
    out.push(t(x.still ? "นิ่ง" : "ขยับ"));
    if (x.sec) out.push(t(x.cut ? `${Math.round(x.sec)} วิ (ดูแค่ 30 วิแรก)` : `${x.sec < 10 ? x.sec : Math.round(x.sec)} วิ`));
    if (x.loop) out.push(t("🔁 วนเนียน")); if (x.go) out.push(t("ตัวเลื่อนเอง", "dim")); if (x.un) out.push(t("สแกนไม่ชัด", "dim"));
    return out.join("");
  }
  const propName = (p) => { const e = (B().library.props || []).find((y) => y.path === p); return e ? e.name : String(p).slice(String(p).lastIndexOf("/") + 1).split(".")[0]; };
  function libFilterHtml(kind) {
    const pill = (on, attr, txt) => `<button class="pill ${on ? "on" : ""}" ${attr}>${esc(txt)}</button>`;
    const r = lib.res[kind], c = (r && r.count) || null, f = lib.f[kind];
    if (r && r.book === false) return `<div class="muted">⚠️ ปุ่มกรองใช้ได้เมื่อเปิด Portkey_Emote v1.7.0 ขึ้นไป ตอนนี้ค้นได้ด้วยชื่ออย่างเดียว</div>`;
    const n = (v) => (c ? ` (${Number(v).toLocaleString()})` : "");
    const first = kind === "anims" ? F_ANIM.map((x) => (x ? pill(f.includes(x[0]), `data-bag-libf="${x[0]}"`, x[1]) : `<span class="psep"></span>`)).join("")
      : pill(f.includes("hold"), `data-bag-libf="hold"`, `✋ น่าจะถือได้${n(c && c.hold)}`) + pill(!f.includes("hold"), `data-bag-libf="hold-off"`, `ทั้งหมด${n(c && c.all)}`);
    const checks = [["", "ใช้ได้ทั้งหมด"], ["todo", "ยังไม่ตรวจ"], ["ok", `✔ ยืนยันแล้ว${n(c && c.ok)}`], ["bad", kind === "anims" ? "✖ ใช้ไม่ได้" : `✖ ไม่ใช้${n(c && c.bad)}`]];
    return `<div class="row chips">${first}${f.length && kind === "anims" ? `<button class="pill" data-bag-libf="">ล้าง</button>` : ""}</div>
      <div class="row chips">${checks.map(([k, t]) => pill(lib.check[kind] === k, `data-bag-libcheck="${k}"`, t)).join("")}${kind === "anims" && c ? `<span class="muted">สแกนแล้ว ${c.scan.toLocaleString()} จาก ${c.all.toLocaleString()} ท่า · พิมพ์ /posebook ในแชทเพื่อสแกน</span>` : ""}</div>`;
  }
  /** ช่องแก้ ✎ (ใช้ทั้งในรายการและแผงไล่ดู) */
  function markForm(kind, x) {
    const d = lib.mark.d, opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(t)}</option>`;
    const nm = `<input class="pq" data-bag-mf="name" placeholder="ชื่อไทย" maxlength="40" autocomplete="off" value="${esc(d.name ?? x.th ?? "")}">`;
    const body = kind === "props" ? `<select data-bag-mf="v">${opt("", "ยังไม่ยืนยัน", d.v ?? x.v)}${Object.entries(V_PROP).map(([v, t]) => opt(v, t, d.v ?? x.v)).join("")}</select>`
      : `<select data-bag-mf="b">${x.b || d.b ? "" : opt("", "ท่าอะไร", "")}${Object.entries(B_TXT).map(([v, t]) => opt(v, t, d.b ?? x.b)).join("")}</select>
        <select data-bag-mf="own">${opt("0", "🖐️ มือเปล่า", String(Number(d.own ?? x.own)))}${opt("1", "🥤 มีของติดมา", String(Number(d.own ?? x.own)))}</select>
        <select data-bag-mf="prop" data-search="1">${opt("", "คู่กับของ: ไม่มี", d.prop ?? x.prop)}${x.prop && !(B().library.props || []).some((y) => y.path === x.prop) ? opt(x.prop, propName(x.prop), d.prop ?? x.prop) : ""}${(B().library.props || []).map((y) => opt(y.path, y.name, d.prop ?? x.prop)).join("")}</select>`;
    return `<div class="mform">${nm}${body}<div class="pr"><button class="btn" data-bag-mksave="1">✔ บันทึก</button><button class="btn alt" data-bag-mkedit="">ยกเลิก</button></div></div>`;
  }
  const libRow = (kind, path) => { const r = lib.res[kind]; return (r && r.rows.find((x) => x.path === path)) || null; };
  function libMark(kind, path, d) { act("libMark", { kind, path, d, find: libFindNow(kind) }); }
  function markField(el) {
    const k = el.dataset.bagMf; if (!lib.mark || !k) return false;
    lib.mark.d[k] = k === "own" ? el.value === "1" : el.value; return true;
  }
  /** ปุ่ม ✔ ✎ ✖ ในรายการ */
  function markClick(kind, d) {
    if (d.bagMkedit !== undefined) { lib.mark = d.bagMkedit ? { kind, path: d.bagMkedit, d: {} } : null; updateLibList(kind); return true; }
    if (d.bagMksave) { const m = lib.mark; if (!m) return true; lib.mark = null; libMark(m.kind, m.path, markOut(m)); return true; }
    if (d.bagMk) { const x = libRow(kind, d.bagMk); if (x) libMark(kind, x.path, { v: x.v === d.v ? "" : d.v }); return true; }
    return false;
  }
  /** กดบันทึกในช่องแก้ = ยืนยันด้วย (ของในมือใช้ค่าที่เลือกเอง) */
  const markOut = (m) => (m.kind === "props" ? { ...m.d } : { ...m.d, v: "ok" });
  function onLibRow(data) {
    const r = lib.res[data.kind], more = data.more || [];
    for (const u of [data, ...more]) {   // more = ท่าอื่นในชุดที่ได้คำตอบเดียวกัน
      const i = r ? r.rows.findIndex((x) => x.path === u.row.path) : -1; if (i < 0) continue;
      const old = r.rows[i];
      r.rows[i] = { ...u.row, gone: !u.keep };
      if (!old.gone !== !!u.keep) r.gone = Math.max(0, (r.gone || 0) + (u.keep ? -1 : 1));   // หลุดจากตัวกรองแล้ว หน้าถัดไปต้องนับใหม่
    }
    if (r && data.count) r.count = data.count;
    updateLibList(data.kind); updateLibFilter(data.kind);
    if (browse && browse.src === data.kind) {
      const it = browse.list.find((x) => x.key === data.row.path); if (it) it.name = rowName(data.row);
      for (const u of more) browse.done.add(u.row.path);
      if (browse.adv === data.row.path) { browse.adv = ""; brAdvance(); } else if (typeof A.miniUpdate === "function") A.miniUpdate({ label: browse.list[browse.i].name });
    }
  }
  function updateLibFilter(kind) { const el = $("bag-lib-filter"); if (el && A.sub(TAB_LIB) === kind) el.innerHTML = libFilterHtml(kind); }
  const nextOffset = (r, d) => (d > 0 ? r.offset + r.rows.length - (r.gone || 0) : r.offset > 0 ? Math.max(0, r.offset - 60) : -1);
  const hasPage = (r, d) => (d > 0 ? nextOffset(r, 1) < r.total - (r.gone || 0) : r.offset > 0);

  function libPage(kind) {
    const mode = lib.mode[kind], L = B().library[kind] || [];
    const total = (B().gameTotals || {})[kind] || 0;
    const cats2 = mode === "mine" ? [...new Set(L.map((x) => x.cat))] : catsOf(kind);
    const canEdit = P("library");
    return `${lib.previewing ? `<div class="playbar">▶ ${KIND_TXT[kind].play} <b>${esc(lib.previewing)}</b> บนตัวคุณ<span style="flex:1"></span><button class="btn alt" data-bag-a="previewStop">หยุด</button></div>` : ""}
      <div class="row"><button class="pill ${mode === "mine" ? "on" : ""}" data-bag-libmode="mine">คลังของเซิร์ฟ (${L.length})</button>
        <button class="pill ${mode === "game" ? "on" : ""}" data-bag-libmode="game">ค้นจากไฟล์เกม (${total.toLocaleString()})</button></div>
      ${kind === "props" ? `<div class="row"><span class="muted">🖐️ ท่าถือเริ่มต้น</span>${canEdit ? `<select id="bag-holdpose" data-search="1" style="min-width:220px">${poseOpts(B().holdPose || "", "(ยังไม่เลือก · ยืนมือห้อย)")}</select>` : `<b>${esc(poseName(B().holdPose) || "(ยังไม่เลือก)")}</b>`}<span class="muted">ของทุกชิ้นที่ยังไม่ได้ตั้งท่าถือจะใช้ท่านี้ (จำไว้ที่เซิร์ฟ) · ตั้งท่าถือของแต่ละชิ้นได้ที่ ✏️</span></div>` : ""}
      <div class="muted">▶ = ไล่ดูในจอเกม: เมนูหดไปทางขวา กด <kbd>←</kbd> <kbd>→</kbd> เปลี่ยนชิ้น · <kbd>↑</kbd> ค้นหา · <kbd>Esc</kbd> หยุด</div>
      <input id="bag-lq" data-kind="${kind}" placeholder="🔍 ${KIND_TXT[kind].ph}" value="${esc(lib.q[kind])}" autocomplete="off" style="width:100%">
      <div class="row chips"><button class="pill ${!lib.cat[kind] ? "on" : ""}" data-bag-libcat="">ทั้งหมด</button>${cats2.map((c) => `<button class="pill ${c === lib.cat[kind] ? "on" : ""}" data-bag-libcat="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      ${mode === "game" ? `<div id="bag-lib-filter">${libFilterHtml(kind)}</div>` : ""}
      <div class="box" id="bag-lib-list">${libListHtml(kind)}</div>
      ${mode === "mine" && canEdit ? `<div class="box"><h3>เพิ่มเองด้วยพาธ</h3><div class="row" style="align-items:flex-start"><textarea id="bag-lib-path" data-kind="${kind}" rows="3" spellcheck="false" placeholder="วางพาธ /Game/... ได้หลายพาธ บรรทัดละ 1 พาธ" style="flex:2;min-width:260px;resize:vertical">${esc(lib.paste[kind])}</textarea>
        <div style="flex:1;min-width:180px;display:flex;flex-direction:column;gap:6px"><button class="btn blue" data-bag-libseepath="${kind}">▶ ดูก่อน</button><div class="row"><input id="bag-lib-name" data-kind="${kind}" placeholder="ชื่อภาษาไทย" maxlength="36" value="${esc(lib.pasteName[kind])}" style="flex:1"><button class="btn alt" data-bag-libaddpath="${kind}">เพิ่มเลย</button></div></div></div>
        <div class="muted" id="bag-lib-pinfo">${pasteInfo(kind)}</div></div>` : ""}
      <div class="muted">${mode === "mine" ? `ท่าทางและของในมือที่อยู่ในคลังของเซิร์ฟเท่านั้น ที่เลือกได้ตอนตั้งค่าคำสั่งคลิกขวา` : kind === "anims" ? `ป้ายมี ? = ระบบเดา · ✔ = ป้ายที่เห็นถูกหมด · ✎ แก้ · ✖ ใช้ไม่ได้ (ซ่อน กดปุ่มกรอง "ใช้ไม่ได้" เพื่อเรียกคืน) · ที่ยืนยันแล้วสแกนใหม่ไม่ทับ` : `คัดจากชื่อไฟล์ บางชิ้นอาจใหญ่เกินมือ · ✔ ถือได้ · ✎ เลือก ใหญ่ไป / ไม่ใช่ของถือ หรือตั้งชื่อ · ✖ ไม่ใช่ของถือ (ซ่อน)`}</div>`;
  }
  // v2.20.1 วางพาธ: ดูก่อนแล้วค่อยเก็บ · รับหลายพาธ (คั่นด้วยบรรทัด เว้นวรรค หรือ ,) · ไม่มี .ชื่อ ท้ายพาธก็เติมให้
  const PASTE_MAX = 50;
  function pasteList(kind) {
    const out = [];
    for (let p of String(lib.paste[kind] || "").split(/[\s,;"'`]+/)) {
      p = p.replace(/^Phoenix\/Content\//, "/Game/").replace(/\.uasset$/i, "");
      if (!/^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(p) || p.endsWith("/")) continue;
      const n = p.slice(p.lastIndexOf("/") + 1); if (!n.includes(".")) p += `.${n}`;
      if (!out.includes(p)) out.push(p);
    }
    return out.slice(0, PASTE_MAX);
  }
  const libEnt = (kind, p) => (B().library[kind] || []).find((x) => x.path === p);
  function pasteInfo(kind) {
    const l = pasteList(kind), have = l.map((p) => libEnt(kind, p)).filter(Boolean);
    if (!l.length) return lib.paste[kind].trim() ? "⚠️ ไม่พบพาธที่ขึ้นต้นด้วย /Game/" : "กด ▶ ดูก่อน แล้วค่อยตั้งชื่อเก็บในแผงได้ ยังไม่เพิ่มจนกว่าจะกด ⭐ เก็บ";
    return `พบ ${l.length} พาธ${l.length === PASTE_MAX ? " (สูงสุดต่อครั้ง)" : ""}${have.length ? ` · มีในคลังแล้ว: ${have.slice(0, 5).map((x) => `"${esc(x.name)}"`).join(", ")}${have.length > 5 ? ` และอีก ${have.length - 5}` : ""}` : ""}`;
  }
  // v1.5.0 🖐️ ท่าตอนถือ: เลือกจากท่าในคลังของเซิร์ฟ
  const poseOpts = (sel, none) => `<option value="">${esc(none)}</option><option value="none" ${sel === "none" ? "selected" : ""}>🖐️ มือเปล่า (ไม่เล่นท่า)</option>${(B().library.anims || []).map((a) => `<option value="${esc(a.path)}" ${a.path === sel ? "selected" : ""}>${esc(a.name)}</option>`).join("")}`;
  const poseName = (p) => { if (p === "none") return "มือเปล่า (ไม่เล่นท่า)"; const a = (B().library.anims || []).find((x) => x.path === p); return a ? a.name : p ? p.slice(p.lastIndexOf("/") + 1).split(".")[0] : ""; };
  function libMine(kind) {
    const q = lib.q[kind].trim().toLowerCase(), cat = lib.cat[kind];
    return (B().library[kind] || []).filter((x) => (!cat || x.cat === cat) && (!q || `${x.name} ${x.path}`.toLowerCase().includes(q)));
  }
  // v1.9.0 รายการที่ไล่ดูได้ (ตามที่ค้นอยู่)
  function libRows(kind) {
    if (lib.mode[kind] === "mine") return libMine(kind).map((x) => ({ key: x.path, name: x.name }));
    const r = lib.res[kind]; return r ? r.rows.map((x) => ({ key: x.path, name: rowName(x) })) : [];
  }
  function libListHtml(kind) {
    const mode = lib.mode[kind], canEdit = P("library");
    const q = lib.q[kind].trim().toLowerCase(), cat = lib.cat[kind];
    if (mode === "mine") {
      const rows = libMine(kind);
      return rows.map((x) => lib.editing === x.id
        ? `<div class="lrow edit"><input id="bag-le-name" value="${esc(x.name)}" maxlength="40" style="flex:1"><input id="bag-le-cat" value="${esc(x.cat)}" maxlength="20" style="width:110px">${kind === "props" ? `<select id="bag-le-pose" data-search="1" title="ท่าตอนถือ">${poseOpts(x.pose, "🖐️ ท่าตอนถือ: (ไม่ใช้)")}</select>` : ""}<button class="btn" data-bag-libsave="${esc(x.id)}">บันทึก</button><button class="btn alt" data-bag-libedit="">ยกเลิก</button></div>`
        : `<div class="lrow"><div class="nm"><b>${esc(x.name)}</b> <span class="muted">${esc(x.path.slice(x.path.lastIndexOf("/") + 1).split(".")[0])}</span>${kind === "props" && x.pose ? ` <span class="tagc" title="ท่าตอนถือ">🖐️ ${esc(poseName(x.pose))}</span>` : ""}</div><span class="tagc">${esc(x.cat)}</span>
          <button class="btn alt mini" data-bag-try="${esc(x.path)}" data-name="${esc(x.name)}" title="ไล่ดูในจอเกม (← → เปลี่ยนชิ้น)">▶</button>
          ${canEdit && kind === "props" ? `<button class="btn ${lib.holdId === x.id ? "gold" : "alt"} mini" data-bag-hold="${esc(x.id)}" title="ปรับการถือ: มือ ขนาด ตำแหน่ง มุม">🖐️${x.hold ? " ✓" : ""}</button>` : ""}
          ${canEdit ? `<button class="btn alt mini" data-bag-libedit="${esc(x.id)}" title="แก้ชื่อ">✏️</button><button class="btn bad mini" data-bag-a="libDelete" data-kind="${kind}" data-id="${esc(x.id)}" data-confirm="ลบ ${esc(x.name)} ออกจากคลัง?" title="ลบ">×</button>` : ""}</div>${lib.holdId === x.id ? holdEditor(x) : ""}`).join("")
        || `<div class="muted">ไม่มีรายการ${q || cat ? "ที่ตรงกับคำค้น" : " กด \"ค้นจากไฟล์เกม\" เพื่อหาแล้วเพิ่มเข้าคลัง"}</div>`;
    }
    const r = lib.res[kind];
    if (!r) return `<div class="muted">กำลังค้นหา…</div>`;
    const head = `<div class="muted">พบ ${r.total.toLocaleString()} รายการ${r.total > 60 ? ` · แสดง ${(r.offset + 1).toLocaleString()}-${(r.offset + r.rows.length).toLocaleString()}` : ""}</div>`;
    const mk = (x, v, txt, tip) => `<button class="btn mini ${x.v === v ? (v === "ok" ? "gold" : "bad") : "alt"}" data-bag-mk="${esc(x.path)}" data-v="${v}" title="${tip}${x.v === v ? " (กดซ้ำ = ยกเลิก)" : ""}">${txt}</button>`;
    const rows = r.rows.map((x) => `<div class="lrow ${x.gone ? "gone" : ""}">${x.inLib ? `<span class="star" title="อยู่ในคลังแล้ว">⭐</span>` : ""}<div class="nm">${x.th ? `<b>${esc(x.th)}</b> <span class="muted">${esc(x.name)}</span>` : esc(x.name)}${r.book ? `<div class="ptags">${libTags(kind, x)}</div>` : ""}</div><span class="tagc">${esc(x.cat)}</span>
        <button class="btn alt mini" data-bag-try="${esc(x.path)}" data-name="${esc(rowName(x))}" title="ไล่ดูในจอเกม (← → เปลี่ยนชิ้น)">▶</button>
        ${canEdit && r.book ? `${mk(x, "ok", "✔", kind === "anims" ? "ถูกต้อง" : "ถือได้")}<button class="btn alt mini" data-bag-mkedit="${esc(x.path)}" title="แก้ป้าย / ตั้งชื่อไทย">✎</button>${mk(x, kind === "anims" ? "bad" : x.v === "big" ? "big" : "no", "✖", kind === "anims" ? "ใช้ไม่ได้" : x.v === "big" ? "ใหญ่ไป" : "ไม่ใช่ของถือ")}` : ""}
        ${!x.inLib && canEdit ? `<button class="btn alt" data-bag-libadd="${esc(x.path)}">⭐ เพิ่ม</button>` : ""}</div>
        ${lib.mark && lib.mark.kind === kind && lib.mark.path === x.path && !browse ? `<div class="lrow edit">${markForm(kind, x)}</div>` : ""}
        ${lib.adding === x.path ? `<div class="lrow edit"><input id="bag-la-name" placeholder="ตั้งชื่อภาษาไทย" maxlength="40" value="${esc(x.th || "")}" style="flex:1"><button class="btn" data-bag-libaddok="${esc(x.path)}" data-cat="${esc(x.cat)}">บันทึกเข้าคลัง</button><button class="btn alt" data-bag-libadd="">ยกเลิก</button></div>` : ""}`).join("");
    const pager = hasPage(r, 1) || hasPage(r, -1) ? `<div class="row" style="justify-content:center">${hasPage(r, -1) ? `<button class="btn alt" data-bag-libpage="-1">← ก่อนหน้า</button>` : ""}${hasPage(r, 1) ? `<button class="btn alt" data-bag-libpage="1">ถัดไป →</button>` : ""}</div>` : "";
    return head + (rows || `<div class="muted">ไม่พบ ลองคำค้นอื่น หรือกดปุ่มกรองที่เปิดอยู่ออก</div>`) + pager;
  }
  // v1.7.5 🖐️ ปรับการถือ (ใช้ทุกที่ที่ถือของชิ้นนี้: คำสั่งไอเท็ม คลังเอฟเฟกต์ ฟาร์ม)
  const HOLD_DEF = { hand: "r", scale: 1, ox: 0, oy: 0, oz: 0, rp: 0, ry: 0, rr: 0 };
  const L2_DEF = { prop: "", scale: 1, ox: 0, oy: 0, oz: 0, rp: 0, ry: 0, rr: 0 };   // v1.9.0 🙌 มือซ้าย
  function holdEditor(x) {
    const h = lib.hold || { ...HOLD_DEF };
    const rngOf = (o, pre) => (k, t, lo, hi, st, unit) => `<label class="hold-r"><span>${t}</span><input type="range" min="${lo}" max="${hi}" step="${st}" data-bag-hv="${pre}${k}" value="${o[k]}"><input type="number" min="${lo}" max="${hi}" step="${st}" data-bag-hv="${pre}${k}" value="${o[k]}" style="width:70px"><small>${unit}</small></label>`;
    const sliders = (r) => `${r("scale", "ขนาด", 0.1, 5, 0.05, "เท่า")}${r("ox", "เลื่อน X (หน้า/หลัง)", -50, 50, 0.5, "ซม.")}${r("oy", "เลื่อน Y (ซ้าย/ขวา)", -50, 50, 0.5, "ซม.")}${r("oz", "เลื่อน Z (ขึ้น/ลง)", -50, 50, 0.5, "ซม.")}
      ${r("rp", "หมุน ก้ม/เงย", -180, 180, 1, "องศา")}${r("ry", "หมุน ซ้าย/ขวา", -180, 180, 1, "องศา")}${r("rr", "หมุน ตะแคง", -180, 180, 1, "องศา")}`;
    const l2 = h.hand === "b" ? { ...L2_DEF, ...(h.l2 || {}) } : null;
    return `<div class="lrow edit" style="flex-direction:column;align-items:stretch;gap:6px">
      <div class="row"><b>🖐️ ปรับการถือ: ${esc(x.name)}</b><span class="muted">มือ</span>${[["r", "✋ ขวา"], ["l", "🤚 ซ้าย"], ["b", "🙌 สองมือ"]].map(([v, t]) => `<button class="pill ${h.hand === v ? "on" : ""}" data-bag-hhand="${v}">${t}</button>`).join("")}</div>
      ${l2 ? `<div class="muted"><b>✋ มือขวา</b></div>` : ""}${sliders(rngOf(h, ""))}
      ${l2 ? `<div class="row"><b>🤚 มือซ้ายถือ</b><select data-bag-hl2prop="1" data-search="1" style="flex:1"><option value="">ชิ้นเดียวกัน (${esc(x.name)})</option>${(B().library.props || []).filter((y) => y.path !== x.path).map((y) => `<option value="${esc(y.path)}" ${y.path === l2.prop ? "selected" : ""}>${esc(y.name)}</option>`).join("")}</select></div>
      ${sliders(rngOf(l2, "l2."))}
      <div class="muted">⚠️ ถ้าเกมถือของได้ทีละชิ้น จะเห็นแค่ของในมือซ้าย ต้องลองในเกม</div>` : ""}
      <div class="muted">ปรับแล้วกด ▶ ลองถือ (หน้าต่างย่อ) · ถ้าเกมไม่รับการเลื่อน/หมุน ของจะถือแบบเดิม แต่มือและขนาดยังใช้ได้</div>
      <div class="row"><button class="btn blue" data-bag-htry="${esc(x.path)}" data-name="${esc(x.name)}">▶ ลองถือ</button><button class="btn alt" data-bag-hreset="1">↺ ค่าตั้งต้น</button><span style="flex:1"></span>
        <button class="btn alt" data-bag-hclose="1">ยกเลิก</button><button class="btn" data-bag-hsave="${esc(x.id)}">💾 บันทึก</button></div></div>`;
  }
  // =====================================================================
  // v1.9.0 ▶ ไล่ดูในจอเกม: เมนูหดไปทางขวา · ← ก่อนหน้า · → ถัดไป · ↑ ค้นหา · F6 หยุด
  // =====================================================================
  let browse = null;        // { src: anims|props|img|web, list: [{ key, name }], i, base, total, game, wait }
  let resumeBrowse = "";    // หลังกด ↑ ค้นหา: กด Enter ในช่องค้นหา = ไล่ดูต่อจากชิ้นแรก
  let browsePv = null, brFocus = "";
  const BR_TITLE = { anims: "🎬 ไล่ดูท่าทาง", props: "✋ ไล่ดูของในมือ", img: "🖼️ ไล่ดูรูป", web: "🌐 ไล่ดูรูปจากเว็บ" };
  const brInfo = () => `${(browse.base + browse.i + 1).toLocaleString()} / ${browse.total.toLocaleString()}`;
  function startBrowse(src, list, i, meta) {
    if (typeof A.miniPlay !== "function") { A.toast("ต้องใช้ Portkey_Admin ที่ย่อหน้าต่างได้", false); return; }
    if (!list.length) { A.toast("ไม่มีรายการให้ดู", false); return; }
    meta = meta || {};
    if (browse) endBrowse();   // v2.3.0 เริ่มใหม่จากในแผง (เปลี่ยนหมวด / ค้นหา): ปิดรอบเก่าก่อน ไม่ให้มันล้างรอบใหม่
    browse = { src, list, i: Math.max(0, Math.min(list.length - 1, i || 0)), base: meta.base || 0, total: meta.total || list.length, game: !!meta.game, paste: !!meta.paste, wait: 0, auto: !!meta.auto, idle: 0, done: new Set() };
    resumeBrowse = ""; lib.previewing = "";
    const it = browse.list[browse.i], me = browse;
    const brEnd = () => { if (browse === me) endBrowse(); };   // แผงของรอบเก่าปิด ไม่ล้างรอบใหม่
    A.miniPlay({ persistent: true, wide: true, title: BR_TITLE[src], label: it.name, info: brInfo(), lines: [["←", "ชิ้นก่อนหน้า"], ["→", "ชิ้นถัดไป"], ["↑", "ค้นหา"], ...(src === "anims" || src === "props" ? [["เว้นวรรค", "เล่นเอง / พัก"]] : [])], body: brBody, onPanel: brPanel, onStop: brEnd, onEnd: brEnd });
    if (src === "img" || src === "web") act("browseKeys", {});
    brShow();
  }
  // v2.3.0 แผงไล่ดู: เลือกจากรายการ (ค้นหาได้) · เปลี่ยนหมวด · ค้นหา · ⭐ เก็บเข้าคลัง ได้ในแผงเลย
  let brName = "", brQ = null;   // ที่กำลังพิมพ์ในแผง (แผงวาดใหม่ทุกครั้งที่เปลี่ยนชิ้น)
  // v2.4.0 ปรับการถือในแผงไล่ดูของในมือ (ก่อนเก็บเข้าคลัง)
  const BR_SL = [["scale", "ขนาด", 0.1, 5, 0.05, 1], ["ox", "เลื่อน X", -50, 50, 0.5, 0], ["oy", "เลื่อน Y", -50, 50, 0.5, 0], ["oz", "เลื่อน Z (ขึ้น-ลง)", -50, 50, 0.5, 0], ["rp", "หมุน X (ก้ม-เงย)", -180, 180, 1, 0], ["ry", "หมุน Y (ซ้าย-ขวา)", -180, 180, 1, 0], ["rr", "หมุน Z (ตะแคง)", -180, 180, 1, 0]];
  const brHoldDefault = () => ({ hand: "r", scale: 1, ox: 0, oy: 0, oz: 0, rp: 0, ry: 0, rr: 0 });
  let brHold = brHoldDefault(), brPose = "", brSig = "", brHoldTimer = 0, brFreeze = true;   // v2.5.1 ⏸ ค้างท่า (เปิดไว้ตั้งแต่แรก)
  const brSigNow = () => { const it = browse && browse.list[browse.i]; return [it && it.key, !!brEnt(), (B().library.anims || []).length, (B().library[browse.src] || []).length].join("|"); };
  const brEnt = () => { const it = browse && browse.list[browse.i]; return it ? (B().library[browse.src] || []).find((x) => x.path === it.key) : null; };
  const brHoldOut = () => (brHold.hand === "b" ? { ...brHold, l2: { prop: "", scale: brHold.scale, ox: brHold.ox, oy: brHold.oy, oz: brHold.oz, rp: brHold.rp, ry: brHold.ry, rr: brHold.rr } } : { ...brHold });
  function brHoldSend() {   // ลากแถบ: ส่งถี่สุดทุก 120ms (ค่าล่าสุดถึงเซิร์ฟเสมอ)
    if (brHoldTimer) return;
    brHoldTimer = setTimeout(() => { brHoldTimer = 0; const it = browse && browse.list[browse.i]; if (it && browse.src === "props") act("preview", { prop: it.key, hold: brHoldOut(), seconds: 30, browse: true, reequip: true }); }, 120);
  }
  function brHoldHtml() {
    const fmt = (k, v) => (k === "rp" || k === "ry" || k === "rr" ? `${v}°` : k === "scale" ? `×${v}` : `${v}`);
    return `<div class="pf hold">
      <button class="pall" data-bag-brgizmo="1">🎯 ลากแกนในเกม</button>
      <div class="pr"><select data-bag-brhand="1">${[["r", "✋ มือขวา"], ["l", "🤚 มือซ้าย"], ["b", "🙌 สองมือ"]].map(([v, t]) => `<option value="${v}" ${brHold.hand === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="pr"><select data-bag-brpose="1" style="flex:1">${poseOpts(brPose, "🖐️ ท่าถือ: ท่าตั้งต้น")}</select><button class="frz ${brFreeze ? "on" : ""}" data-bag-brfreeze="1" title="ค้างท่านิ่ง / เล่นวน">${brFreeze ? "⏸ ค้างท่า" : "▶ เล่นวน"}</button></div>
      ${BR_SL.map(([k, t, mn, mx, st]) => `<label class="sl"><span>${t}</span><b data-bag-brhv="${k}">${fmt(k, brHold[k])}</b><input type="range" data-bag-brh="${k}" min="${mn}" max="${mx}" step="${st}" value="${brHold[k]}" title="ดับเบิลคลิก = กลับค่าตั้งต้น"></label>`).join("")}
    </div>`;
  }
  // v2.5.0 🎥 กล้องหันหน้าตัวละคร (แบบลองชุด) ตอนไล่ดูท่าทาง / ของในมือ
  let brCam = { mode: "full", zoom: 1 };
  const brCamHtml = () => `<div class="pf cam">
      <div class="pr"><span>🎥</span>${[["full", "ทั้งตัว"], ["half", "ครึ่งตัว"]].map(([v, t]) => `<button class="${brCam.mode === v ? "on" : ""}" data-bag-brcam="${v}">${t}</button>`).join("")}<button data-bag-brturn="-30" title="หมุนตัวซ้าย">⟲</button><button data-bag-brturn="30" title="หมุนตัวขวา">⟳</button></div>
      <label class="sl"><span>ซูม</span><b data-bag-brzv="1">×${brCam.zoom}</b><input type="range" data-bag-brzoom="1" min="0.4" max="2" step="0.05" value="${brCam.zoom}" title="ดับเบิลคลิก = กลับค่าตั้งต้น"></label>
    </div>`;
  const brLibKind = () => browse && (browse.src === "anims" || browse.src === "props");
  function brBody() {
    if (!browse) return "";
    const src = browse.src, it = browse.list[browse.i];
    let h = "";
    if (brLibKind() && browse.paste) h += `<div class="i">จากพาธที่วาง · ยังไม่เพิ่มเข้าคลังจนกว่าจะกด ⭐ เก็บ</div>`;
    else if (brLibKind()) {
      const game = lib.mode[src] === "game";
      const cats = game ? catsOf(src) : [...new Set((B().library[src] || []).map((x) => x.cat || "อื่น ๆ"))];
      h += `<div class="i">${game ? "ค้นจากไฟล์เกม" : "คลังของเรา"}</div>
        <select data-bag-brcat="1"><option value="">ทุกหมวด</option>${cats.map((c) => `<option value="${esc(c)}" ${c === lib.cat[src] ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        <input class="pq" data-bag-brq="1" placeholder="🔍 พิมพ์คำค้น แล้วกด Enter" value="${esc(brQ ?? lib.q[src])}" autocomplete="off">`;
    }
    h += `<select data-bag-brsel="1" data-live="bag-brsel">${browse.list.map((x, i) => `<option value="${i}" ${i === browse.i ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>`;
    if (browse.game && browse.total > browse.list.length) h += `<div class="i">รายการนี้ ${(browse.base + 1).toLocaleString()}–${(browse.base + browse.list.length).toLocaleString()} จาก ${browse.total.toLocaleString()} · ◀ ▶ ที่ปลายรายการ = หน้าถัดไป</div>`;
    if (it) h += brMarkHtml(src, it);
    if (it && brLibKind()) h += brAutoHtml();
    if ((src === "anims" || src === "props") && it) h += brCamHtml();
    if (src === "props" && it && P("library")) h += brHoldHtml();
    if (brLibKind() && it && P("library")) {
      const inLib = libEnt(src, it.key);
      h += inLib ? `<div class="okx">✓ อยู่ในคลังแล้ว ชื่อ "${esc(inLib.name)}"</div>${src === "props" ? `<button class="pall" data-bag-brsavehold="1">💾 บันทึกตำแหน่ง</button>` : ""}`
        : `<div class="pr"><input class="pq" data-bag-brname="1" placeholder="ชื่อไทย เช่น ดื่มน้ำ" maxlength="40" autocomplete="off" value="${esc(brName)}"><button data-bag-brsave="1">⭐ เก็บ</button></div>`;
    }
    return h;
  }
  // v2.20.0 ยืนยันข้อมูลในแผงไล่ดู (เฉพาะโหมดค้นจากไฟล์เกม) · ปุ่ม 1 2 3 · กดแล้วไปชิ้นถัดไปเอง
  const BR_MARK = { anims: [["มือเปล่า", { own: false, v: "ok" }], ["มีของ", { own: true, v: "ok" }], ["ใช้ไม่ได้", { v: "bad" }]], props: [["ถือได้", { v: "ok" }], ["ใหญ่ไป", { v: "big" }], ["ไม่ใช่ของถือ", { v: "no" }]] };
  const brRow = (src, it) => (browse && browse.game && brLibKind() && P("library") && lib.res[src] && lib.res[src].book ? libRow(src, it.key) : null);
  function brMarkHtml(src, it) {
    const x = brRow(src, it); if (!x) return "";
    if (lib.mark && lib.mark.path === x.path) return `<div class="pf">${markForm(src, x)}</div>`;
    const on = (d) => x.v === d.v && (d.own === undefined || (x.own === d.own && x.v === "ok"));
    return `<div class="pf mark"><div class="ptags">${libTags(src, x)}</div>
      <div class="pr">${BR_MARK[src].map(([t, d], i) => `<button class="${on(d) ? "on" : ""}" data-bag-brmark="${i + 1}"><kbd>${i + 1}</kbd> ${t}</button>`).join("")}</div>
      <div class="pr">${src === "anims" ? `<button data-bag-brmark="ok">✔ ถูกต้อง</button>` : ""}<button data-bag-brmark="edit">✎ แก้</button></div>
      ${src === "anims" && x.set > 1 ? `<label class="set"><input type="checkbox" data-bag-brset="1" ${setAll ? "checked" : ""}> 1 / 2 ใช้กับทั้งชุด (${x.set} ท่า)</label>` : ""}</div>`;
  }
  // v2.20.1 ▶▶ เล่นเอง: เลื่อนให้เองทุกกี่วินาที · ท่าที่ผ่านไปโดยไม่กด = จดว่ามือเปล่า (เฉพาะโหมดค้นจากไฟล์เกม) · ข้ามท่าที่ตอบแล้ว
  const AUTO_SEC = [1, 1.5, 2, 3, 5], AUTO_IDLE = 100;
  let autoSec = 2, autoTimer = 0, setAll = true;
  const answered = (x) => !!x && (!!x.v || x.ownGuess === false);
  const brMarks = () => { const it = browse && browse.list[browse.i]; return !!it && browse.src === "anims" && !!brRow("anims", it); };
  function brAutoHtml() {
    return `<div class="pf auto"><div class="pr"><button class="${browse.auto ? "on" : ""}" data-bag-brauto="1">${browse.auto ? "⏸ พัก" : "▶▶ เล่นเอง"}</button><select data-bag-brsec="1" title="เลื่อนทุกกี่วินาที">${AUTO_SEC.map((n) => `<option value="${n}" ${n === autoSec ? "selected" : ""}>${n} วิ</option>`).join("")}</select></div>
      <div class="i">${brMarks() ? "ผ่านไปโดยไม่กด = จดว่ามือเปล่า เห็นของในมือกด 2 · ← ย้อนไปแก้ (พักให้เอง)" : "เลื่อนให้ดูเฉย ๆ ไม่จดอะไร"}</div></div>`;
  }
  function brAuto(on, why) {
    clearTimeout(autoTimer); autoTimer = 0; if (!browse) return;
    const was = browse.auto; browse.auto = !!on && brLibKind(); browse.idle = 0;
    if (why) A.toast(why, true);
    const bt = was !== browse.auto && document.querySelector("#pkb-shrink [data-bag-brauto]");   // เปลี่ยนแค่ปุ่ม ไม่วาดแผงใหม่ (อาจกำลังพิมพ์อยู่)
    if (bt) { bt.classList.toggle("on", browse.auto); bt.textContent = browse.auto ? "⏸ พัก" : "▶▶ เล่นเอง"; }
    brAutoWait();
  }
  function brAutoWait() { clearTimeout(autoTimer); autoTimer = 0; if (browse && browse.auto) autoTimer = setTimeout(brAutoTick, autoSec * 1000); }
  function brAutoTick() {
    autoTimer = 0; if (!browse || !browse.auto || browse.wait) return;
    const it = browse.list[browse.i], x = brRow(browse.src, it);
    if (browse.src !== "anims" || !x || answered(x)) { brAdvance(); return; }
    if (++browse.idle > AUTO_IDLE) { brAuto(false, `ผ่านมา ${AUTO_IDLE} ท่าโดยไม่ได้กดอะไร พักไว้ก่อน กดเว้นวรรคเพื่อเล่นต่อ`); return; }
    browse.adv = x.path; libMark("anims", x.path, { own: false, set: setAll });
  }
  /** ไปชิ้นถัดไปที่ยังต้องดู: ข้ามท่าในชุดที่เพิ่งตอบ · เล่นเองข้ามทุกท่าที่ตอบแล้ว */
  const brSkip = (key) => browse.done.has(key) || (browse.auto && browse.game && browse.src === "anims" && answered(libRow("anims", key)));
  function brAdvance() {
    for (let n = browse.i + 1; n < browse.list.length; n++) if (!brSkip(browse.list[n].key)) { browse.i = n; brShow(); return; }
    if (browse.game && hasPage(lib.res[browse.src], 1)) { browse.wait = 1; browse.hop = true; brPage(1); return; }
    if (browse.auto) brAuto(false); else A.miniUpdate({});
    A.toast("หมดรายการแล้ว", true);
  }
  function brPage(d) {
    const r = lib.res[browse.src], e = r.rows[d > 0 ? r.rows.length - 1 : 0];
    libSearch(browse.src, nextOffset(r, d), browse.src === "anims" && e ? { [d > 0 ? "after" : "before"]: e.path } : null);
  }
  function brMark(k) {
    const it = browse && browse.list[browse.i], x = it && brRow(browse.src, it); if (!x) return;
    browse.idle = 0;
    if (k === "edit") { brAuto(false); lib.mark = { kind: browse.src, path: x.path, d: {} }; A.miniUpdate({}); return; }
    const d = k === "ok" ? { v: "ok" } : BR_MARK[browse.src][Number(k) - 1][1], name = brName.trim();
    clearTimeout(autoTimer); autoTimer = 0; browse.adv = x.path; lib.mark = null;
    libMark(browse.src, x.path, { ...d, ...(setAll && typeof d.own === "boolean" ? { set: true } : {}), ...(name && name !== x.th ? { name } : {}) });
  }
  function brRestart() {
    const src = browse.src; brAuto(false);
    if (lib.mode[src] === "game") { lib.browseAfter = src; libSearch(src); return; }
    const rows = libRows(src);
    if (!rows.length) { A.toast("ไม่เจอในคลัง ลองคำอื่น", false); return; }
    startBrowse(src, rows, 0);
  }
  function brPanel(e) {
    if (!browse) return;
    const el = e.target, src = browse.src;
    if (el.dataset && el.dataset.bagBrset !== undefined) { if (e.type === "change") setAll = !!el.checked; return; }
    if (el.dataset && el.dataset.bagBrsec !== undefined) { if (e.type === "change") { autoSec = Number(el.value) || 2; brAutoWait(); } return; }
    if (browse.auto && e.type === "input" && (el.dataset.bagBrname !== undefined || el.dataset.bagBrq !== undefined)) brAuto(false);   // กำลังพิมพ์ = พัก
    if (el.dataset && el.dataset.bagMf && (e.type === "input" || e.type === "change")) { markField(el); return; }
    if (e.type === "click") {
      const mb = el.closest && el.closest("[data-bag-brmark], [data-bag-mksave], [data-bag-mkedit]");
      if (mb) {
        if (mb.dataset.bagBrmark) { brMark(mb.dataset.bagBrmark); return; }
        const m = lib.mark; lib.mark = null;
        if (mb.dataset.bagMksave && m) { browse.adv = m.path; libMark(m.kind, m.path, markOut(m)); } else A.miniUpdate({});
        return;
      }
      if (el.closest && el.closest("[data-bag-brauto]")) { brAuto(!browse.auto); return; }
      if (el.closest && el.closest("[data-bag-brfreeze]")) { brFreeze = !brFreeze; const fb = el.closest("[data-bag-brfreeze]"); fb.classList.toggle("on", brFreeze); fb.textContent = brFreeze ? "⏸ ค้างท่า" : "▶ เล่นวน"; brShow(true); return; }
      if (el.closest && el.closest("[data-bag-brgizmo]")) { brGizmo(); return; }
      const cb = el.closest && el.closest("[data-bag-brcam], [data-bag-brturn]");
      if (cb) {
        if (cb.dataset.bagBrcam) { brCam.mode = cb.dataset.bagBrcam; document.querySelectorAll("#pkb-shrink [data-bag-brcam]").forEach((b) => b.classList.toggle("on", b === cb)); act("cam", { mode: brCam.mode }); }
        else act("cam", { turn: Number(cb.dataset.bagBrturn) || 0 });
        return;
      }
      if (el.dataset && el.dataset.bagBrzoom !== undefined && e.detail === 2) { brCam.zoom = 1; el.value = 1; brZoomLabel(); act("cam", { zoom: 1 }); return; }
      if (el.dataset && el.dataset.bagBrh !== undefined && e.detail === 2) {   // ดับเบิลคลิกแถบ = กลับค่าตั้งต้น
        const k = el.dataset.bagBrh, d = brHoldDefault()[k];
        el.value = d; brHold[k] = d; brHoldLabel(k); brHoldSend(); return;
      }
      if (el.closest && el.closest("[data-bag-brsavehold]")) {
        const ent = brEnt();
        if (ent) act("libSave", { kind: "props", id: ent.id, hold: brHoldOut(), pose: brPose });
        return;
      }
      if (!(el.closest && el.closest("[data-bag-brsave]"))) return;
      const it = browse.list[browse.i], inp = document.querySelector("#pkb-shrink [data-bag-brname]");
      const name = inp ? inp.value.trim() : "";
      if (!name) { A.toast("ตั้งชื่อไทยก่อนเก็บ", false); if (inp) inp.focus(); return; }
      act("libAdd", { kind: src, path: it.key, name, ...(src === "props" ? { hold: brHoldOut(), pose: brPose } : {}) }); brName = "";
      return;
    }
    if (e.type === "input") {
      if (el.dataset.bagBrzoom !== undefined) { brCam.zoom = Number(el.value) || 1; brZoomLabel(); brZoomSend(); return; }
      if (el.dataset.bagBrh !== undefined) { const k = el.dataset.bagBrh; brHold[k] = Number(el.value); brHoldLabel(k); brHoldSend(); return; }
      if (el.dataset.bagBrname !== undefined) brName = el.value; if (el.dataset.bagBrq !== undefined) brQ = el.value; return;
    }
    if (e.type !== "change") return;
    if (el.dataset.bagBrh !== undefined || el.dataset.bagBrzoom !== undefined) return;
    if (el.dataset.bagBrhand !== undefined) { brHold.hand = el.value === "l" || el.value === "b" ? el.value : "r"; brHoldSend(); return; }
    if (el.dataset.bagBrpose !== undefined) { brPose = el.value; brShow(true); return; }
    if (el.dataset.bagBrsel !== undefined) { const i = Number(el.value); if (i >= 0 && i < browse.list.length) { browse.i = i; brShow(); } return; }
    if (el.dataset.bagBrcat !== undefined && brLibKind()) { lib.cat[src] = el.value; if (lib.mode[src] === "game") lib.res[src] = null; brRestart(); return; }
    if (el.dataset.bagBrq !== undefined && brLibKind()) { brQ = null; if (el.value === lib.q[src]) return; lib.q[src] = el.value; brRestart(); }
  }
  // v2.15.0 🎯 ปรับด้วยแกนลากในเกม: แผงนี้ซ่อนระหว่างปรับ เสร็จแล้วกลับมาพร้อมค่าใหม่
  function brGizmo() {
    const it = browse && browse.list[browse.i]; if (!it || browse.src !== "props") return;
    clearTimeout(brHoldTimer); brHoldTimer = 0; brAuto(false);
    act("gizmoStart", { prop: it.key, name: it.name, hold: brHoldOut(), pose: brPose, frozen: brFreeze });
  }
  const brGizmoHide = (on) => document.documentElement.classList.toggle("pkb-gizmo", on);
  function brGizmoDone(d) {
    brGizmoHide(!!d.on); if (d.on) return;
    const it = browse && browse.list[browse.i]; if (!it || browse.src !== "props" || it.key !== d.prop) return;
    if (d.failed) A.toast("เปิดหน้าลากแกนไม่ได้", false);
    if (d.save && d.hold) {
      brHold = { ...brHoldDefault(), ...d.hold }; delete brHold.l2; brPose = d.pose || "";
      A.toast(d.saved ? `บันทึกตำแหน่ง "${d.saved}" แล้ว` : "ได้ตำแหน่งใหม่แล้ว ตั้งชื่อแล้วกด ⭐ เก็บ", true);
    }
    brShow(true);
  }
  let brZoomTimer = 0;
  function brZoomSend() { if (brZoomTimer) return; brZoomTimer = setTimeout(() => { brZoomTimer = 0; act("cam", { zoom: brCam.zoom }); }, 120); }
  function brZoomLabel() { const b = document.querySelector("#pkb-shrink [data-bag-brzv]"); if (b) b.textContent = `×${brCam.zoom}`; }
  function brHoldLabel(k) {
    const b = document.querySelector(`#pkb-shrink [data-bag-brhv="${k}"]`);
    if (b) b.textContent = k === "rp" || k === "ry" || k === "rr" ? `${brHold[k]}°` : k === "scale" ? `×${brHold[k]}` : `${brHold[k]}`;
  }
  /** v2.27.0 ท่าที่ไอเท็มใช้ถือของชิ้นนี้จริง (แบบเดียวกับ itemPose ฝั่งเซิร์ฟ) */
  function itemPose(path) {
    const l = new Set();
    for (const it of Object.values(B().catalog || {})) for (const c of it.cmds || []) for (const e of c.effects || []) if (e.type === "anim" && e.keep && e.prop === path) l.add((e.clips || [])[0] || "none");
    return l.size === 1 ? [...l][0] : "";
  }
  function brShow(keepHold) {   // keepHold = เปลี่ยนท่าถือ ไม่เปลี่ยนชิ้น (ค่าที่ปรับไว้ยังอยู่)
    const it = browse.list[browse.i];
    const row = brRow(browse.src, it);
    if (!keepHold) { brName = (row && row.th) || ""; lib.mark = null; browse.adv = ""; }
    if (browse.src === "anims") act("preview", { clips: [it.key], seconds: 30, browse: true, ...(row && row.prop && !row.own ? { prop: row.prop } : {}) });   // จับคู่ของไว้ = ถือให้ดูด้วย
    else if (browse.src === "props") {
      const ent = (B().library.props || []).find((x) => x.path === it.key);
      if (!keepHold) { brHold = ent && ent.hold ? { ...brHoldDefault(), ...ent.hold } : brHoldDefault(); delete brHold.l2; brPose = itemPose(it.key) || (ent && ent.pose) || ""; }
      act("preview", { prop: it.key, hold: brHoldOut(), seconds: 30, browse: true, freeze: brFreeze, ...(brPose === "none" ? { pose: "none" } : brPose ? { clips: [brPose] } : {}) });
    }
    else brOverlay(it);
    if (typeof A.miniUpdate === "function") A.miniUpdate({ label: it.name, info: brInfo() });
    brSig = brSigNow(); brAutoWait();
  }
  function brOverlay(it) {
    if (!browsePv) { browsePv = document.createElement("div"); browsePv.className = "wgame"; document.body.appendChild(browsePv); }
    const img = browse.src === "web" ? wimg(it.key) : `src="${esc(U(it.key))}"`;
    browsePv.innerHTML = `<div class="slot"><img ${img} alt=""></div><div class="big"><img ${img} alt=""></div><div class="cap">${esc(it.name)} · ขนาดช่องกระเป๋า / ภาพใหญ่</div>`;
  }
  function endBrowse() {
    if (!browse) return;
    clearTimeout(autoTimer); autoTimer = 0;
    const b = browse; browse = null; lib.mark = null; brGizmoHide(false);
    act("previewStop", {});
    if (browsePv) { browsePv.remove(); browsePv = null; }
    const it = b.list[b.i]; brFocus = it ? it.key : "";
    setTimeout(brScroll, 120);
  }
  // กลับเมนูแล้วเลื่อนไปชิ้นที่ดูอยู่ล่าสุด
  function brScroll() {
    if (!brFocus) return;
    const k = CSS.escape(brFocus);
    const el = document.querySelector(`[data-bag-try="${k}"], [data-bag-imgview="${k}"], [data-bag-wkey="${k}"]`);
    if (!el) return;
    document.querySelectorAll(".brlast").forEach((x) => x.classList.remove("brlast"));
    const row = el.closest(".lrow, .libcell, .wcell") || el;
    row.classList.add("brlast"); row.scrollIntoView({ block: "center" });
  }
  function browseOp(op) {
    if (!browse) return;
    if (op === "search") {
      const src = browse.src;
      A.miniEnd(true);
      resumeBrowse = src;
      setTimeout(() => { const q = $(src === "web" ? "bag-web-q" : src === "img" ? "bag-img-q" : "bag-lq"); if (q) { q.focus(); q.select(); } A.toast("พิมพ์คำค้น แล้วกด Enter เพื่อไล่ดูต่อ", true); }, 160);
      return;
    }
    if (op === "auto") { if (brLibKind()) brAuto(!browse.auto); return; }
    if (/^mark[123]$/.test(op)) { brMark(op.slice(4)); return; }
    if (op !== "next" && op !== "prev") return;
    browse.idle = 0; if (op === "prev" && browse.auto) brAuto(false);   // ย้อน = อยากดูให้ชัด
    const d = op === "next" ? 1 : -1, n = browse.i + d;
    if (n >= 0 && n < browse.list.length) { browse.i = n; brShow(); return; }
    if (browse.game) {   // ค้นจากไฟล์เกม: ถึงท้าย/ต้นหน้า → โหลดหน้าถัดไป/ก่อนหน้า
      const r = lib.res[browse.src];
      if (r && hasPage(r, d)) { browse.wait = d; brPage(d); } else A.toast(d > 0 ? "หมดรายการแล้ว" : "นี่คือชิ้นแรกแล้ว", true);
      return;
    }
    if (browse.list.length > 1) { browse.i = d > 0 ? 0 : browse.list.length - 1; brShow(); }   // วนกลับ
  }
  // ผลค้นหาจากไฟล์เกมมาถึง: ไล่ดูต่อ
  function brLibResult(data) {
    if (browse && browse.game && browse.wait && data.kind === browse.src) {
      const rows = (data.rows || []).map((x) => ({ key: x.path, name: rowName(x) }));
      if (!rows.length) { browse.wait = 0; browse.hop = false; if (browse.auto) brAuto(false); A.toast("หมดรายการแล้ว", true); return; }
      browse.list = rows; browse.base = data.offset; browse.total = data.total;
      browse.i = browse.wait > 0 ? 0 : rows.length - 1; browse.wait = 0;
      if (browse.hop) { browse.hop = false; if (brSkip(rows[0].key)) { brAdvance(); return; } }   // มาจากกดตอบ / เล่นเอง: ข้ามท่าที่ตอบแล้ว
      brShow();
      return;
    }
    if (lib.browseAfter === data.kind) { lib.browseAfter = false; startBrowse(data.kind, (data.rows || []).map((x) => ({ key: x.path, name: rowName(x) })), 0, { game: true, base: data.offset, total: data.total }); }
  }
  // Enter ในช่องค้นหาหลังกด ↑
  function brResumeKey(e) {
    if (!resumeBrowse || e.key !== "Enter" || !e.target) return false;
    const id = e.target.id, src = resumeBrowse;
    if (id === "bag-lq" && (src === "anims" || src === "props")) {
      e.preventDefault(); resumeBrowse = "";
      if (lib.mode[src] === "game") { clearTimeout(libTimer); lib.q[src] = e.target.value; lib.browseAfter = src; libSearch(src); }
      else startBrowse(src, libRows(src), 0);
      return true;
    }
    if (id === "bag-web-q" && src === "web") { e.preventDefault(); resumeBrowse = ""; web.q = e.target.value; startBrowse("web", webHits().slice(0, WEB_MAX).map((x) => ({ key: x.rel, name: x.name })), 0); return true; }
    if (id === "bag-img-q" && src === "img") { e.preventDefault(); resumeBrowse = ""; imgQ = e.target.value; startBrowse("img", imgRows(), 0); return true; }
    return false;
  }

  function libSearch(kind, offset = 0, near = null) { lib.pending[kind] = true; act("libSearch", { kind, ...libFindNow(kind), offset, ...(near || {}) }); }   // near = { after | before: พาธ }
  function updateLibList(kind) { const el = $("bag-lib-list"); if (el && A.sub(TAB_LIB) === kind) el.innerHTML = libListHtml(kind); }

  // v1.9.0 ติ๊กเลือกรูป → มีช่องชื่อขึ้นมา · ตั้งชื่อเรียงกัน · 💾 บันทึกชื่อ / 🗑 ลบ หลายรูปพร้อมกัน · 👁 ไล่ดูในจอเกม
  const imgPick = new Map();   // path -> ชื่อที่กำลังแก้
  let imgQ = "";
  function imgList() {
    const qq = imgQ.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return (B().images || []).filter((x) => x.cat === imgCat && qq.every((w) => `${x.name || ""} ${x.file}`.toLowerCase().includes(w)));
  }
  const imgRows = () => imgList().map((x) => ({ key: x.path, name: x.name || x.file }));
  function imgGrid() {
    const ed = P("images");
    return imgList().map((x) => { const on = imgPick.has(x.path);
      return `<div class="libcell ${on ? "sel" : ""}">${x.isNew ? `<span class="new">ใหม่</span>` : ""}<div class="tw"><img src="${esc(U(x.path))}" alt=""></div>
        <div class="fn">${esc(x.file)}</div>
        ${on ? `<input data-bag-imgnm="${esc(x.path)}" value="${esc(imgPick.get(x.path))}" placeholder="ตั้งชื่อ" maxlength="40" style="width:100%">` : `<div class="nk">${esc(x.name || "")}</div>`}
        <div class="row" style="flex-wrap:nowrap">${ed ? `<button class="btn ${on ? "" : "alt"} mini" data-bag-imgpick="${esc(x.path)}" style="flex:1">${on ? "☑ เลือกแล้ว" : "☐ เลือก"}</button>` : ""}<button class="btn alt mini" data-bag-imgview="${esc(x.path)}" title="ไล่ดูในจอเกม">👁</button></div>
      </div>`; }).join("") || `<div class="muted">${imgQ ? "ไม่เจอรูปที่ค้น" : "ยังไม่มีรูปในโฟลเดอร์นี้"}</div>`;
  }
  function imgSelBar() {
    const n = imgPick.size;
    if (!n || !P("images")) return "";
    return `<div class="row selbar"><b>เลือก ${n} รูป</b><input id="bag-img-seq" placeholder="ตั้งชื่อเรียงกัน เช่น ดอกเดซี่" maxlength="34" style="flex:1;min-width:140px"><button class="btn alt" data-bag-imgseq="1">ตั้งชื่อเรียงกัน</button>
      <button class="btn" data-bag-imgsave="1">💾 บันทึกชื่อ (${n})</button><button class="btn bad" data-bag-imgdel="1">🗑 ลบ (${n})</button><button class="btn alt" data-bag-imgclear="1">✖ ล้างที่เลือก</button></div>`;
  }
  function imagesPage() {
    const count = (c) => (B().images || []).filter((x) => x.cat === c).length;
    return `<div class="box"><div class="row"><h3 style="flex:1">คลังรูป</h3><button class="btn alt" data-bag-a="imagesRescan">🔄 โหลดรายการรูปใหม่</button></div>
      <div class="row">${Object.keys(CAT_LABEL).map((c) => `<button class="pill ${c === imgCat ? "on" : ""}" data-bag-imgcat="${c}">${CAT_LABEL[c]} (${count(c)})</button>`).join("")}</div>
      <div class="muted">📁 วางรูปที่ <b>${esc(B().imgFolder)}\\${imgCat}\\</b> (png, webp, jpg, gif) แล้วกดโหลดรายการรูปใหม่ · ติ๊ก ☐ เลือก เพื่อตั้งชื่อหรือลบหลายรูปพร้อมกัน · 👁 = ไล่ดูในจอเกม (← →) · ผู้เล่นจะเห็นรูปใหม่หลังพิมพ์ ensure Portkey_Bag</div>
      <div class="row"><input id="bag-img-q" placeholder="🔍 ค้นชื่อรูป" value="${esc(imgQ)}" style="flex:1" autocomplete="off">${P("images") ? `<button class="btn alt" data-bag-imgall="1">☑ เลือกทั้งหมดที่เห็น</button>` : ""}</div>
      <div id="bag-img-bar">${imgSelBar()}</div>
      <div class="lib" id="bag-img-grid">${imgGrid()}</div></div>`;
  }
  const seqName = (base, i, n) => `${base} ${String(i + 1).padStart(String(n).length > 1 ? 2 : 1, "0")}`;

  // =====================================================================
  // v1.8.0 🌐 รูปจากเว็บ cdn.tools.deniz.cyou → ⭐ เพิ่มเข้าคลัง (เซิร์ฟดาวน์โหลดมาเก็บไว้ ใช้ได้แม้เว็บล่ม)
  // =====================================================================
  const WEB_MAX = 300;
  const web = { all: null, loading: false, fail: "", q: "", dir: "", picked: new Map(), view: -1, names: {} };   // v1.9.0 picked: rel -> ชื่อ
  // ชื่อไฟล์ในคลัง ต้องตรงกับ webFile() ฝั่งเซิร์ฟ
  const webLocal = (rel) => "img/items/web_" + String(rel).replace(/^icons\//, "").replace(/\//g, "_").replace(/[^A-Za-z0-9_.\-]/g, "").slice(-110);
  const webIn = (rel) => (B().images || []).some((x) => x.path === webLocal(rel));
  const pretty = (f) => f.replace(/\.[^.]+$/, "").replace(/^(UI_T_|wy_)/, "").replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim();
  async function webLoad() {
    if (web.all || web.loading) return;
    web.loading = true; web.fail = "";
    try {
      const [idx, names] = await Promise.all([fetch(WEB + "index.json").then((r) => r.json()), fetch(WEB + "names/en.json").then((r) => r.json()).catch(() => ({}))]);
      const out = [];
      for (const [dir, files] of Object.entries(idx.dirs || {})) {
        if (!dir.startsWith("icons/")) continue;   // เว็บมีรูปของเกมอื่นปนอยู่ เอาเฉพาะของ Hogwarts
        for (const f of files) {
          if (!/\.(webp|png|jpe?g)$/i.test(f)) continue;
          const rel = `${dir}/${f}`, key = rel.replace(/\.[^.]+$/, "");
          out.push({ rel, dir, name: names[key] || pretty(f), kind: /^wy_/.test(f) ? "wy" : /^UI_T_/.test(f) ? "ui" : "" });
        }
      }
      web.names = names; web.all = out;
    } catch (e) { web.fail = "โหลดรายชื่อจากเว็บไม่ได้ (เว็บล่มหรือไม่มีเน็ต) · รูปที่อยู่ในคลังแล้วยังใช้ได้ตามปกติ"; }
    web.loading = false;
    if (A.sub(TAB_LIB) === "webimg") A.render();
  }
  const dirName = (d) => web.names[d] || d.replace(/^icons\//, "").replace(/\//g, " › ");
  function webHits() {
    const qq = web.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return (web.all || []).filter((x) => (!web.dir || x.dir === web.dir || x.dir.startsWith(web.dir + "/")) && qq.every((w) => x.name.toLowerCase().includes(w) || x.rel.toLowerCase().includes(w)));
  }
  const KIND_TAG = { wy: `<span class="wtag wy" title="เว็บทำเอง ใช้ฟรีกับเซิร์ฟที่ไม่หาเงิน ต้องให้เครดิต">wy_</span>`, ui: `<span class="wtag ui" title="รูปจากในเกม ลิขสิทธิ์เป็นของเจ้าของเกม">UI_T_</span>` };
  function webGrid() {
    if (web.fail) return `<div class="err" style="padding:10px">${esc(web.fail)}</div>`;
    if (!web.all) return `<div class="muted" style="padding:10px">กำลังโหลดรายชื่อจากเว็บ…</div>`;
    const hits = webHits();
    return `<div class="muted">พบ ${hits.length} รูป${hits.length > WEB_MAX ? ` · แสดง ${WEB_MAX} รูปแรก พิมพ์ค้นหรือเลือกหมวดเพื่อแคบลง` : ""}</div>
      <div class="gal wgal">${hits.slice(0, WEB_MAX).map((x, i) => { const inl = webIn(x.rel), on = web.picked.has(x.rel);
        return `<div class="wcell ${on ? "sel" : ""}">${inl ? `<span class="new inl">✓ ในคลัง</span>` : ""}
          <button type="button" class="tw wopen" data-bag-wview="${i}" data-bag-wkey="${esc(x.rel)}" title="ดูภาพใหญ่"><img ${wimg(x.rel)} alt=""></button>
          ${on ? `<input data-bag-wnm="${esc(x.rel)}" value="${esc(web.picked.get(x.rel))}" placeholder="ตั้งชื่อในคลัง" maxlength="40" style="width:100%">` : `<div class="nk" title="${esc(x.name)}">${esc(x.name)}</div>`}<div class="fn">${KIND_TAG[x.kind] || ""} ${esc(dirName(x.dir))}</div>
          ${inl ? "" : `<button type="button" class="btn ${on ? "" : "alt"} mini" data-bag-wpick="${esc(x.rel)}">${on ? "☑ เลือกแล้ว" : "☐ เลือก"}</button>`}</div>`; }).join("") || `<div class="muted" style="grid-column:1/-1;padding:20px">ไม่เจอรูปที่ค้น</div>`}</div>`;
  }
  function webPage() {
    webLoad();
    const dirs = web.all ? [...new Set(web.all.map((x) => x.dir))].sort() : [];
    const tops = [...new Set(dirs.map((d) => d.split("/").slice(0, 3).join("/")))];
    return `<div class="box"><div class="row"><h3 style="flex:1">🌐 รูปจากเว็บ</h3>
        <button class="btn alt" data-bag-wall="1" title="เลือกรูปที่เห็น (ที่ยังไม่อยู่ในคลัง) สูงสุด 50 รูป">☑ เลือกทั้งหมดที่เห็น</button>
        <button class="btn gold" data-bag-wadd="1" ${web.picked.size ? "" : "disabled"}>⭐ เพิ่มเข้าคลัง (${web.picked.size})</button>${web.picked.size ? `<button class="btn alt" data-bag-wclear="1">✖ ล้างที่เลือก</button>` : ""}</div>
      ${web.picked.size ? `<div class="row selbar"><b>เลือก ${web.picked.size} รูป</b> <span class="muted">แก้ชื่อได้ในช่องใต้รูป</span><input id="bag-web-seq" placeholder="ตั้งชื่อเรียงกัน เช่น ดอกเดซี่" maxlength="34" style="flex:1;min-width:140px"><button class="btn alt" data-bag-wseq="1">ตั้งชื่อเรียงกัน</button></div>` : ""}
      <div class="muted">ค้นรูปจากเว็บ แล้วกด ⭐ เพิ่มเข้าคลัง เซิร์ฟจะดาวน์โหลดไฟล์มาเก็บไว้ในโฟลเดอร์รูปสินค้า (เว็บล่มก็ยังมีรูปอยู่) · รูปที่เพิ่มแล้วเลือกได้ใน 🖼️ รูป, ร้านค้า, รูปไอเท็ม, รูปเมล็ด/ผลผลิตของฟาร์ม · ผู้เล่นจะเห็นหลังพิมพ์ ensure Portkey_Bag</div>
      <div class="row"><input id="bag-web-q" placeholder="🔍 ค้นชื่อรูป (ภาษาอังกฤษ) เช่น pumpkin, mandrake, potion" value="${esc(web.q)}" style="flex:1" autocomplete="off">
        <select id="bag-web-dir" data-search="1"><option value="">ทุกหมวด${web.all ? ` (${web.all.length})` : ""}</option>${tops.map((t) => `<optgroup label="${esc(dirName(t))}">${dirs.filter((d) => d === t || d.startsWith(t + "/")).map((d) => `<option value="${esc(d)}" ${d === web.dir ? "selected" : ""}>${esc(dirName(d))} (${web.all.filter((x) => x.dir === d).length})</option>`).join("")}</optgroup>`).join("")}</select></div>
      <div id="bag-web-res">${webGrid()}</div>
      <div class="muted wcredit">รูปจาก <b>Hogwarts Icons</b> (cdn.tools.deniz.cyou · github.com/denizwp/hogwarts-icons) โปรเจกต์แฟนเมดที่ไม่เกี่ยวกับผู้สร้างเกม · <span class="wtag wy">wy_</span> = เว็บทำเอง ใช้ฟรีกับเซิร์ฟที่ไม่หาเงิน ต้องให้เครดิต · <span class="wtag ui">UI_T_</span> = รูปจากในเกม ลิขสิทธิ์เป็นของเจ้าของเกม</div></div>`;
  }
  // ภาพใหญ่ + ◀ ▶ + 👁 ดูในเกม + ⭐ เพิ่มเข้าคลังรูปนี้
  function drawWebView() {
    let m = $("bag-wview");
    const hits = webHits(), x = hits[web.view];
    if (web.view < 0 || !x) { if (m) m.remove(); web.view = -1; return; }
    if (!m) { m = document.createElement("div"); m.id = "bag-wview"; m.className = "modal show"; document.body.appendChild(m); }
    const inl = webIn(x.rel);
    m.innerHTML = `<div class="picker wview"><header><h1>🖼️ ${esc(x.name)}</h1><span class="muted">${web.view + 1} / ${Math.min(hits.length, WEB_MAX)}</span><button class="x" data-bag-wclose="1">&times;</button></header>
      <div class="wbig"><button class="btn alt" data-bag-wstep="-1" ${web.view > 0 ? "" : "disabled"}>◀</button>
        <div class="tw"><img ${wimg(x.rel)} alt=""></div>
        <button class="btn alt" data-bag-wstep="1" ${web.view < Math.min(hits.length, WEB_MAX) - 1 ? "" : "disabled"}>▶</button></div>
      <div class="foot col"><div>${KIND_TAG[x.kind] || ""} <span class="muted">${esc(dirName(x.dir))} · ${esc(x.rel.split("/").pop())}</span></div>
        <div class="row">${inl ? `<span class="new" style="position:static">✓ อยู่ในคลังแล้ว</span>` : `<input id="bag-wname" placeholder="ชื่อเล่นในคลัง (ว่าง = ${esc(x.name)})" maxlength="40" style="flex:1"><button class="btn gold" data-bag-waddone="${esc(x.rel)}">⭐ เพิ่มเข้าคลังรูปนี้</button>`}
          <button class="btn blue" data-bag-wgame="${esc(x.rel)}">👁 ไล่ดูในจอเกม</button></div></div></div>`;
  }
  // เซิร์ฟดาวน์โหลดเองไม่ได้ → หน้าเมนูโหลดแล้วส่งไปเก็บ
  async function webUpload(items) {
    for (let i = 0; i < items.length; i++) {
      const x = items[i];
      try {
        const buf = await fetch(WEB + x.rel).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
        let bin = ""; const u8 = new Uint8Array(buf); for (let j = 0; j < u8.length; j += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(j, j + 0x8000));
        act("webImgUpload", { rel: x.rel, name: x.name || "", b64: btoa(bin), last: i === items.length - 1 });
      } catch { A.toast(`โหลด ${x.rel.split("/").pop()} จากเว็บไม่ได้`, false); }
      await new Promise((ok) => setTimeout(ok, 150));
    }
    act("imagesRescan", {});
  }
  function webClick(d) {
    if (d.bagWview !== undefined) { web.view = Number(d.bagWview); drawWebView(); return true; }
    if (d.bagWclose) { web.view = -1; drawWebView(); return true; }
    if (d.bagWstep) { web.view = Math.max(0, web.view + Number(d.bagWstep)); drawWebView(); return true; }
    const wname = (rel) => ((web.all || []).find((x) => x.rel === rel) || {}).name || "";
    if (d.bagWpick) {
      const rel = d.bagWpick;
      if (web.picked.has(rel)) web.picked.delete(rel); else if (web.picked.size < 50) web.picked.set(rel, wname(rel)); else A.toast("เลือกได้ครั้งละ 50 รูป", false);
      A.render();
      if (web.picked.has(rel)) { const inp = document.querySelector(`[data-bag-wnm="${CSS.escape(rel)}"]`); if (inp) { inp.focus({ preventScroll: true }); inp.select(); } }   // v2.5.0 พิมพ์ชื่อได้ทันที
      return true;
    }
    if (d.bagWall) {
      for (const x of webHits().slice(0, WEB_MAX)) { if (web.picked.size >= 50) break; if (!webIn(x.rel) && !web.picked.has(x.rel)) web.picked.set(x.rel, x.name); }
      if (web.picked.size >= 50) A.toast("เลือกได้ครั้งละ 50 รูป", false);
      A.render(); return true;
    }
    if (d.bagWseq) {
      const base = (val("bag-web-seq") || "").trim(); if (!base) { A.toast("พิมพ์ชื่อก่อน เช่น ดอกเดซี่", false); return true; }
      const keys = [...web.picked.keys()]; keys.forEach((rel, i) => web.picked.set(rel, seqName(base, i, keys.length)));
      A.render(); return true;
    }
    if (d.bagWclear) { web.picked.clear(); A.render(); return true; }
    if (d.bagWadd) {
      const items = [...web.picked].map(([rel, name]) => ({ rel, name: String(name || "").trim() || wname(rel) }));
      if (items.length) { act("webImgAdd", { items }); web.picked.clear(); A.render(); }
      return true;
    }
    if (d.bagWaddone) { const x = (web.all || []).find((y) => y.rel === d.bagWaddone); const nm = (val("bag-wname") || "").trim() || (x ? x.name : ""); act("webImgAdd", { items: [{ rel: d.bagWaddone, name: nm }] }); web.view = -1; drawWebView(); return true; }
    if (d.bagWgame) { const hits = webHits().slice(0, WEB_MAX); const i = Math.max(0, hits.findIndex((y) => y.rel === d.bagWgame)); web.view = -1; drawWebView(); startBrowse("web", hits.map((x) => ({ key: x.rel, name: x.name })), i); return true; }
    return false;
  }

  // =====================================================================
  // ⚙️ ตั้งค่า > กระเป๋า (ตั้งค่าร้านอยู่ที่ 🏪 ร้านค้า › ⚙️ ตั้งค่าร้าน)
  // =====================================================================
  function settingsPage() {
    const s = B().settings;
    const f = (id, label, v, type = "text") => `<div class="col"><label>${label}</label><input id="bag-set-${id}" type="${type}" value="${esc(v)}"></div>`;
    return `${starterBox(s, f("startMoney", `เงิน (${esc(s.currency)})`, s.startMoney, "number"))}<div class="box"><h3>ตั้งค่ากระเป๋า</h3>
      <div class="perms">${f("maxWeight", "น้ำหนักกระเป๋าสูงสุด", s.maxWeight, "number")}
      ${f("currency", "ชื่อเงิน", s.currency)}
      ${f("galleonName", "ชื่อเงินสกุลที่ 2", s.galleonName ?? "เกลเลียน")}${f("moneyRangeM", "ระยะให้เงิน/ให้ของ (เมตร)", s.moneyRangeM ?? 1, "number")}
      ${f("bagScale", "ขนาดกระเป๋า (% ของจอ 30-100)", s.bagScale ?? 60, "number")}
      <div class="col"><label>สีกระเป๋า</label><select id="bag-set-bagTone"><option value="dark" ${(s.bagTone || "dark") === "dark" ? "selected" : ""}>น้ำตาลเข้มทุกบ้าน</option><option value="house" ${s.bagTone === "house" ? "selected" : ""}>สีประจำบ้าน</option></select></div>
      <label class="perm" style="align-self:end"><input type="checkbox" id="bag-set-openAnim" ${s.openAnim ? "checked" : ""}> แอนิเมชันตอนเปิดกระเป๋า</label>
      ${f("key-bag", "ปุ่มเปิดกระเป๋า", s.keys.bag)}
      ${f("hotCd", "กดช่องลัดแล้วรอ (วินาที · 0 = ไม่รอ)", s.hotCd ?? 3, "number")}
      ${s.keys.hot.map((k, i) => f(`key-hot${i}`, `ปุ่มลัดช่อง ${i + 1}`, k)).join("")}</div>
      <div class="muted">ชื่อปุ่ม: a-z, 0-9, f1-f12, numpad0-numpad9 · ปุ่มคู่ ctrl+1 หรือ shift+1 ได้ (กด Ctrl ค้างอยู่ เกมจะไม่ร่ายเวทจากปุ่มนั้น) · Alt ใช้ไม่ได้ · ห้ามใช้ปุ่มเดี่ยวที่เกมใช้อยู่ เช่น F10, P, L, I, J, M, Tab, F1-F4, 1-8</div>
      <button class="btn" data-bag-a="settingsSave">บันทึก</button></div>
    ${lookBox(s.look || {})}`;
  }
  // v2.21.0 ผู้เล่นใหม่ได้รับ: เงิน + ของ (บันทึกพร้อมปุ่มบันทึกของตั้งค่ากระเป๋า)
  function starterBox(s, money) {
    const list = starter || (starter = clone((s.starter && s.starter.items) || []));
    const rows = list.map((x, i) => `<div class="row"><select data-keep="no" data-bag-st="${i}:itemId">${itemOptions(x.itemId)}</select><input data-keep="no" data-bag-st="${i}:n" type="number" min="1" max="999" value="${esc(x.n)}" style="width:70px"><span class="muted">ชิ้น</span><button class="btn alt mini" data-bag-stdel="${i}">เอาออก</button></div>`).join("");
    return `<div class="box"><h3>ผู้เล่นใหม่ได้รับ</h3><div class="perms">${money}</div>
      ${rows || `<div class="muted">ยังไม่ได้เลือกไอเท็ม</div>`}
      <div class="row">${list.length < 20 ? `<button class="btn alt" data-bag-stadd="1">＋ เพิ่มไอเท็ม</button>` : ""}<button class="btn" data-bag-a="settingsSave">บันทึก</button></div>
      <div class="muted">ได้ครั้งเดียวตอนเข้าเซิร์ฟครั้งแรก · คนที่เคยเข้าแล้วไม่ได้ย้อนหลัง · 1 บัญชีได้ครั้งเดียว แม้สร้างตัวละครใหม่</div></div>`;
  }
  // v1.7.3: หน้าตากระเป๋า (ใช้กับผู้เล่นทุกคน)
  const LOOK_SHOW = [["pic", "รูป"], ["name", "ชื่อ"], ["desc", "คำอธิบาย"], ["cat", "หมวด"], ["count", "จำนวน"], ["weight", "น้ำหนัก"], ["cmds", "คำสั่งคลิกขวา"], ["hint", "บรรทัดคำแนะนำ"]];
  function lookBox(l) {
    const sel = (id, label, v, opts) => `<div class="col"><label>${label}</label><select id="bag-look-${id}">${opts.map(([k, t]) => `<option value="${k}" ${v === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>`;
    const fonts = [["taviraj", "Taviraj (ตัวมีหัว)"], ["sarabun", "Sarabun (ตัวกลม)"]];
    const num = (id, label, v) => `<div class="col"><label>${label}</label><input id="bag-look-${id}" type="number" min="60" max="200" value="${esc(v ?? 100)}"></div>`;
    const show = l.show || {};
    return `<div class="box"><h3>หน้าตากระเป๋า</h3>
      <div class="perms">
        ${sel("posMode", "ตำแหน่งกระเป๋าตอนเปิด", l.posMode || "center", [["center", "กลางจอทุกครั้ง"], ["session", "จำจนกว่าจะออกเกม"], ["save", "จำถาวรของแต่ละคน"]])}
        <label class="perm" style="align-self:end"><input type="checkbox" id="bag-look-itemDrag" ${l.itemDrag !== false ? "checked" : ""}> ให้ผู้เล่นลากจัดเรียงไอเท็ม</label>
      </div>
      <h4 style="margin:10px 0 4px">กรอบรายละเอียดด้านขวา</h4>
      <div class="perms">${LOOK_SHOW.map(([k, t]) => `<label class="perm"><input type="checkbox" data-bag-look-show="${k}" ${show[k] !== false ? "checked" : ""}> ${t}</label>`).join("")}</div>
      <div class="perms">${num("dSize", "ขนาดตัวหนังสือ (%)", l.dSize)}${sel("dHead", "ตัวหัวข้อ", l.dHead || "taviraj", fonts)}${sel("dBody", "ตัวเนื้อหา", l.dBody || "sarabun", fonts)}</div>
      <h4 style="margin:10px 0 4px">เมนูคลิกขวาและหน้าต่างให้/ทิ้ง</h4>
      <div class="perms">${num("mSize", "ขนาดตัวหนังสือ (%)", l.mSize)}${sel("mHead", "ตัวหัวข้อ", l.mHead || "taviraj", fonts)}${sel("mBody", "ตัวเนื้อหา", l.mBody || "taviraj", fonts)}</div>
      <div class="muted">ขนาด 100% = ขนาดปกติ (ใส่ได้ 60-200) · กดบันทึกด้านบนเพื่อบันทึกทั้งหมด</div></div>`;
  }

  // =====================================================================
  // แท็บผู้เล่น: ปุ่ม + หน้าต่างกระเป๋าซ้อน (ดูอย่างเดียว)
  // =====================================================================
  function playerPanel(p, ctx) {
    if (!B()) return "";
    const can = (k) => P(k) && (ctx.self || p.canManage);
    let h = "";
    if (can("viewBag")) h += `<div class="row" style="border-top:1px solid var(--line);padding-top:8px"><button class="btn" data-bag-a="viewBag" data-sid="${p.sid}">🎒 ดูกระเป๋า</button></div>`;
    if (can("money")) h += `<div class="row"><label>เงิน</label><input id="bag-money-amt" type="number" placeholder="+100 / -50" style="width:110px"><select id="bag-money-cur"><option value="s">${esc(B().settings.currency)}</option><option value="g">${esc(B().settings.galleonName ?? "เกลเลียน")}</option></select><button class="btn" data-bag-a="money" data-sid="${p.sid}">ให้/หัก</button></div>`;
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
      <div class="pkbv-hd"><span class="idchip">ID ${String(d.sid).padStart(3, "0")}</span><b class="nm">${esc(d.name)}${d.sub ? `<small style="display:block;font-size:12px;font-weight:400;opacity:.72">${esc(d.sub)}</small>` : ""}</b>
        <div class="wt"><div class="wt-top"><span>⚖️ น้ำหนัก</span><b>${d.weight} / ${d.maxWeight}</b></div><div class="wbar"><i style="width:${ratio * 100}%;background:${ratio >= .9 ? "#f87171" : ratio >= .7 ? "#facc15" : "#4ade80"}"></i></div></div>
        <span class="chip">💰 ${d.money} ${esc(d.currency)}</span><span class="chip">🪙 ${d.galleon ?? 0} ${esc(d.galleonName ?? "เกลเลียน")}</span><span class="ro">ดูอย่างเดียว</span><button class="x" data-bag-viewclose="1">&times;</button></div>
      <div class="pkbv-body"><div class="pkbv-left">
        <div class="pkbv-cats">${tabs.map(([id, label]) => `<button class="pill ${id === bagCat ? "on" : ""}" data-bag-viewcat="${esc(id)}">${esc(label)}</button>`).join("")}</div>
        <div class="pkbv-grid">${list.map((it) => `<div class="pkbv-slot ${it.id === bagSel ? "sel" : ""}" data-bag-vitem="${esc(it.id)}">${it.fav ? `<span class="fav">⭐</span>` : ""}${it.hot >= 0 ? `<span class="hk">${it.hot + 1}</span>` : ""}${ic(it, 52)}<span class="q">${it.count}</span></div>`).join("") || `<div class="muted" style="grid-column:1/-1;padding:20px;text-align:center">${bagCat === "all" ? "กระเป๋าว่างเปล่า" : "ไม่มีของในหมวดนี้"}</div>`}</div></div>
        <aside class="pkbv-det">${sel ? `<div class="big">${ic(sel, 96)}</div><h2>${esc(sel.label)}</h2>${sel.desc ? `<div class="desc">${esc(sel.desc)}</div>` : ""}
          <div class="kv"><span>จำนวน</span><span>${sel.count} / ${sel.max}</span><span>น้ำหนัก</span><span>${sel.weight} ต่อชิ้น (รวม ${sel.weight * sel.count})</span>
          <span>รหัส</span><span>${esc(sel.id)}</span>${(sel.cmds || []).length ? `<span>คลิกขวา</span><span>${sel.cmds.map((c) => esc(c.name)).join(" · ")}</span>` : ""}</div>`
          : `<div class="muted">ชี้ที่ไอเท็มเพื่อดูรายละเอียด</div>`}
          <div class="muted foot">ให้หรือหักเงิน/ไอเท็ม ใช้หน้า 🎁 แจกของ</div></aside></div></div>`;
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
    if (e.target.closest && e.target.closest("button")) return;   // v1.9.0 ปุ่ม 🗑️ บนการ์ด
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
    if (sortPick) { if (sortPick.has(d.id)) sortPick.delete(d.id); else sortPick.add(d.id); A.render(); return; }   // v1.9.0 โหมดเลือกหลายชิ้น
    openItem(d.id);   // ไม่ได้ลาก = คลิก -> ไปหน้าตั้งค่าไอเท็ม
  });

  // =====================================================================
  // ปุ่ม / ช่องกรอก
  // =====================================================================
  async function onClick(e, b, d) {
    if (picker && e.target.closest("[data-bag-pick-close]")) { picker = null; drawPicker(); return true; }
    if (!Object.keys(d).some((k) => k.startsWith("bag"))) return false;
    if (d.confirm && !(await A.confirm(d.confirm))) return true;

    if (d.bagStadd) { (starter || (starter = [])).push({ itemId: Object.keys(B().catalog).find((id) => !starter.some((x) => x.itemId === id)) || "", n: 1 }); A.render(); return true; }
    if (d.bagStdel !== undefined) { if (starter) starter.splice(Number(d.bagStdel), 1); A.render(); return true; }
    if (d.bagPick) {
      const [obj, k] = d.bagPick.split(".");
      const target = itemDraft;
      openPicker(d.cat, target[k], (v) => {
        target[k] = v;
        // v1.9.1 เลือกรูปไอเท็มแล้วเติมชื่อจากชื่อรูปในคลัง (เฉพาะช่องชื่อที่ยังว่าง / ยังเป็นรหัส / ยังเป็นชื่อที่เติมให้รอบก่อน)
        if (obj === "item" && k === "image") {
          const nm = ((imgInfo(v) || {}).name || "").trim(), cur = (target.label || "").trim();
          if (nm && (!cur || cur === target.id || cur === target._auto)) { target.label = nm; target._auto = nm; }
        }
        A.render();
      });
      return true;
    }
    if (d.bagClear) { const k = d.bagClear.split(".")[1]; itemDraft[k] = ""; A.render(); return true; }

    // ---- หมวด / ไอเท็ม ----
    if (d.bagNewcat) { createDialog("cat"); return true; }
    if (d.bagNewitem) { createDialog("item", d.bagNewitem); return true; }
    if (d.bagOpencat) { openCat(d.bagOpencat); return true; }
    if (d.bagClosecat) { catDraft = null; catSel = ""; editCmd = -1; A.render(); return true; }   // v2.10.1 ออกจากหน้าหมวดที่เปิดอยู่ กลับไปรายการหมวด (ไม่บันทึก)
    if (d.bagSavecat && catDraft) { act("catSave", { id: catDraft.id, label: catDraft.label, icon: catDraft.icon, prefix: (catDraft.prefix || "").trim().toLowerCase(), pos: Number(catDraft.pos), cmds: catDraft.cmds }); return true; }
    if (d.bagSaveitem && itemDraft) {
      const x = itemDraft;
      act("itemSave", { id: x.id, label: x.label, icon: x.icon, image: x.image, desc: x.desc, weight: Number(x.weight), maxStack: Number(x.maxStack), bagCap: Number(x.bagCap) || 0, cmds: x.cmds });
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
        if (d.bagRwadd !== undefined) { const fx = cmd.effects[Number(d.bagRwadd)]; if (fx && fx.pool) fx.pool.push(rwNew()); A.render(); return true; }   // v2.17.0
        if (d.bagRwdel) { const [i, j] = d.bagRwdel.split(":").map(Number), fx = cmd.effects[i]; if (fx && fx.pool) fx.pool.splice(j, 1); A.render(); return true; }
        if (d.bagFxmove) {
          const [i, dir] = d.bagFxmove.split(":").map(Number); const j = i + dir;
          if (j >= 0 && j < cmd.effects.length) { [cmd.effects[i], cmd.effects[j]] = [cmd.effects[j], cmd.effects[i]]; A.render(); }
          return true;
        }
        if (d.bagTryfx !== undefined) { const fx = cmd.effects[Number(d.bagTryfx)]; tryAnim(fx); return true; }
        if (d.bagTrycmd) { if (!cmd.effects.some((x) => x.type === "anim")) A.toast("คำสั่งนี้ไม่มีท่าทางให้ลอง", false); else tryCmd(cmd); return true; }
      }
    }

    // ---- คลัง ----
    if (d.bagLibmode) { const k = A.sub(TAB_LIB); lib.mode[k] = d.bagLibmode; lib.cat[k] = ""; lib.adding = ""; lib.editing = ""; if (d.bagLibmode === "game") lib.res[k] = null; A.render(); return true; }
    if (d.bagLibcat !== undefined) { const k = A.sub(TAB_LIB); lib.cat[k] = d.bagLibcat; if (lib.mode[k] === "game") lib.res[k] = null; A.render(); return true; }
    if (d.bagLibpage) { const k = A.sub(TAB_LIB); const r = lib.res[k], w = Number(d.bagLibpage); if (r && hasPage(r, w)) libSearch(k, nextOffset(r, w)); return true; }
    if (d.bagLibf !== undefined || d.bagLibcheck !== undefined) {   // v2.20.0 ปุ่มกรอง
      const k = A.sub(TAB_LIB), v = d.bagLibf;
      if (d.bagLibcheck !== undefined) lib.check[k] = d.bagLibcheck;
      else if (k === "props") { lib.f.props = v === "hold" ? ["hold"] : []; if (v === "hold" && lib.cat.props === REST_CAT) lib.cat.props = ""; }
      else lib.f.anims = !v ? [] : lib.f.anims.includes(v) ? lib.f.anims.filter((x) => x !== v) : [...lib.f.anims, v];
      lib.mark = null; libSearch(k); A.render(); return true;
    }
    if ((d.bagMk || d.bagMksave || d.bagMkedit !== undefined) && markClick(A.sub(TAB_LIB), d)) return true;
    if (d.bagHold) { if (lib.holdId === d.bagHold) { lib.holdId = ""; lib.hold = null; } else { const e = (B().library.props || []).find((x) => x.id === d.bagHold); lib.holdId = d.bagHold; lib.hold = { ...HOLD_DEF, ...((e && e.hold) || {}) }; } updateLibList(A.sub(TAB_LIB)); return true; }
    if (d.bagHhand && lib.hold) { lib.hold.hand = d.bagHhand; if (d.bagHhand === "b" && !lib.hold.l2) lib.hold.l2 = { ...L2_DEF }; updateLibList(A.sub(TAB_LIB)); return true; }
    if (d.bagHreset && lib.hold) { lib.hold = { ...HOLD_DEF }; updateLibList(A.sub(TAB_LIB)); return true; }
    if (d.bagHclose) { lib.holdId = ""; lib.hold = null; updateLibList(A.sub(TAB_LIB)); return true; }
    if (d.bagHsave && lib.hold) { act("libSave", { kind: "props", id: d.bagHsave, hold: lib.hold }); lib.holdId = ""; lib.hold = null; return true; }
    if (d.bagHtry && lib.hold) {
      const ent = (B().library.props || []).find((x) => x.path === d.bagHtry), pose = itemPose(d.bagHtry) || (ent && ent.pose) || "";   // ไม่มี = เซิร์ฟใช้ท่าถือเริ่มต้น
      act("preview", { prop: d.bagHtry, seconds: 10, hold: lib.hold, ...(pose === "none" ? { pose } : pose ? { clips: [pose] } : {}) });
      showPreview(`🖐️ ${d.name || d.bagHtry}`, 10);
      return true;
    }
    if (d.bagTry) {   // v1.9.0 ▶ = ไล่ดูในจอเกม (← → เปลี่ยนชิ้น) · ของในมืออยู่ในท่าถือเสมอ
      const k = A.sub(TAB_LIB), rows = libRows(k), r = lib.res[k];
      const i = rows.findIndex((x) => x.key === d.bagTry);
      if (i < 0) startBrowse(k, [{ key: d.bagTry, name: d.name || d.bagTry }], 0);
      else startBrowse(k, rows, i, lib.mode[k] === "game" && r ? { game: true, base: r.offset, total: r.total } : null);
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
      const k = d.bagLibaddpath, all = pasteList(k), list = all.filter((p) => !libEnt(k, p)), name = val("bag-lib-name").trim();
      if (!all.length) { A.toast("พาธต้องขึ้นต้นด้วย /Game/", false); return true; }
      if (!list.length) { A.toast(`มีในคลังแล้ว ชื่อ "${libEnt(k, all[0]).name}"`, false); return true; }
      if (!name) { A.toast("ตั้งชื่อก่อนเพิ่ม", false); return true; }
      lib.paste[k] = lib.pasteName[k] = "";
      list.forEach((p, i) => act("libAdd", { kind: k, path: p, name: list.length > 1 ? `${name} ${i + 1}` : name }));
      return true;
    }
    if (d.bagLibseepath) {   // v2.20.1 ดูก่อนเพิ่ม
      const k = d.bagLibseepath, list = pasteList(k);
      if (!list.length) { A.toast("พาธต้องขึ้นต้นด้วย /Game/", false); return true; }
      startBrowse(k, list.map((p) => ({ key: p, name: (libEnt(k, p) || {}).name || p.slice(p.lastIndexOf("/") + 1).split(".")[0] })), 0, { paste: true });
      return true;
    }
    if (d.bagLibedit !== undefined) { lib.editing = d.bagLibedit; updateLibList(A.sub(TAB_LIB)); return true; }
    if (d.bagLibsave) { const k = A.sub(TAB_LIB); act("libSave", { kind: k, id: d.bagLibsave, name: val("bag-le-name"), cat: val("bag-le-cat"), ...(k === "props" ? { pose: val("bag-le-pose") } : {}) }); lib.editing = ""; return true; }
    if (d.bagImgcat) { imgCat = d.bagImgcat; A.render(); return true; }
    if (webClick(d)) return true;   // v1.8.0
    // v1.9.0 รูปในคลัง: ติ๊กเลือก ตั้งชื่อ ลบ ไล่ดู
    if (d.bagImgpick) { const x = (B().images || []).find((y) => y.path === d.bagImgpick); if (imgPick.has(d.bagImgpick)) imgPick.delete(d.bagImgpick); else imgPick.set(d.bagImgpick, (x && x.name) || ""); A.render(); return true; }
    if (d.bagImgall) { for (const x of imgList()) if (!imgPick.has(x.path)) imgPick.set(x.path, x.name || ""); A.render(); return true; }
    if (d.bagImgclear) { imgPick.clear(); A.render(); return true; }
    if (d.bagImgseq) {
      const base = (val("bag-img-seq") || "").trim(); if (!base) { A.toast("พิมพ์ชื่อก่อน เช่น ดอกเดซี่", false); return true; }
      const keys = [...imgPick.keys()]; keys.forEach((k, i) => imgPick.set(k, seqName(base, i, keys.length)));
      A.render(); return true;
    }
    if (d.bagImgsave) { act("imageRenameMany", { items: [...imgPick].map(([path, name]) => ({ path, name })) }); imgPick.clear(); A.render(); return true; }
    if (d.bagImgdel) { act("imageUsage", { paths: [...imgPick.keys()] }); return true; }
    if (d.bagImgview) { const rows = imgRows(); startBrowse("img", rows, Math.max(0, rows.findIndex((x) => x.key === d.bagImgview))); return true; }
    // v1.9.0 ลบไอเท็ม (ถามยืนยันพร้อมบอกว่าใช้อยู่ที่ไหน)
    if (d.bagCdel) { act("itemUsage", { ids: [d.bagCdel] }); return true; }
    if (d.bagSfilt !== undefined) {   // v2.9.1 ตัวกรองหมวด: กดหลายหมวดได้ · ทั้งหมด = ล้าง
      if (!d.bagSfilt) sortCats.clear(); else if (sortCats.has(d.bagSfilt)) sortCats.delete(d.bagSfilt); else sortCats.add(d.bagSfilt);
      A.render(); return true;
    }
    if (d.bagSpick !== undefined) { sortPick = d.bagSpick === "1" ? new Set() : null; A.render(); return true; }
    if (d.bagSdel && sortPick && sortPick.size) { act("itemUsage", { ids: [...sortPick] }); return true; }

    const a = d.bagA;
    if (!a) return false;
    const sid = Number(d.sid);
    switch (a) {
      case "viewBag": bagSel = ""; bagCat = "all"; act(a, { sid }); break;
      case "money": act(a, { sid, amount: Number(val("bag-money-amt")), cur: val("bag-money-cur") }); break;
      case "item": act(a, { sid, itemId: val("bag-item-id"), qty: Number(val("bag-item-qty")) }); break;
      case "catDelete": catDraft = null; catSel = ""; act(a, { id: d.id }); break;
      case "catalogDelete": itemDraft = null; itemSel = ""; act(a, { id: d.id }); break;
      case "libDelete": act(a, { kind: d.kind, id: d.id }); break;
      case "previewStop": lib.previewing = ""; act(a, {}); A.render(); break;
      case "imagesRescan": act(a, {}); break;
      case "settingsSave": {
        const s = B().settings;
        act(a, {
          maxWeight: val("bag-set-maxWeight"), startMoney: val("bag-set-startMoney"), starter: { items: starter || (s.starter && s.starter.items) || [] }, currency: val("bag-set-currency"),
          openAnim: $("bag-set-openAnim").checked, hotCd: val("bag-set-hotCd"),
          galleonName: val("bag-set-galleonName"), moneyRangeM: val("bag-set-moneyRangeM"), bagScale: val("bag-set-bagScale"), bagTone: val("bag-set-bagTone"),
          look: {
            posMode: val("bag-look-posMode"), itemDrag: $("bag-look-itemDrag").checked,
            show: Object.fromEntries([...document.querySelectorAll("[data-bag-look-show]")].map((x) => [x.dataset.bagLookShow, x.checked])),
            dSize: val("bag-look-dSize"), dHead: val("bag-look-dHead"), dBody: val("bag-look-dBody"),
            mSize: val("bag-look-mSize"), mHead: val("bag-look-mHead"), mBody: val("bag-look-mBody"),
          },
          keys: { bag: val("bag-set-key-bag"), hot: s.keys.hot.map((_, i) => val(`bag-set-key-hot${i}`)) },
        });
        break;
      }
      default: return false;
    }
    return true;
  }
  // v2.2.0 ▶ ลองทั้งคำสั่ง: เมนูหดเป็นแผงขวา + ตั้งค่าท่า / ของในมือ / วินาที ในแผงได้เลย (ค่าแก้ลงคำสั่งที่กำลังแก้)
  let tc = null;   // { cmd, timer }
  const tcAnims = () => (tc ? tc.cmd.effects.map((fx, j) => [fx, j]).filter(([fx]) => fx.type === "anim") : []);
  function tcPlay(list) {
    if (!tc) return;
    clearTimeout(tc.timer);
    const steps = list.filter((fx) => (fx.clips || []).length || fx.prop);
    if (!steps.length) { A.toast("เลือกท่าหรือของในมือก่อน", false); return; }
    let n = 0;
    const next = () => {
      if (!tc) return;
      const fx = steps[n++]; if (!fx) return;
      const seconds = Math.max(1, Number(fx.seconds) || 3);
      act("preview", { clips: fx.clips || [], prop: fx.prop || "", seconds });
      if (n < steps.length) tc.timer = setTimeout(next, seconds * 1000 + 300);
    };
    next();
  }
  function tcBody() {
    if (!tc) return "";
    const defs = fxDefs();
    const others = [...new Set(tc.cmd.effects.filter((fx) => fx.type !== "anim").map((fx) => (defs[fx.type] ? defs[fx.type][1] : fx.type)))];
    const list = tcAnims();
    return list.map(([fx, j], n) => `<div class="pf">${list.length > 1 ? `<div class="i">🎬 ท่าที่ ${n + 1}</div>` : ""}
        <select data-bag-pf="${j}:clip">${libOptions("anims", (fx.clips || [])[0] || "", "(ไม่มีท่า)")}</select>
        <select data-bag-pf="${j}:prop">${libOptions("props", fx.prop || "", "(ไม่ถือของ)")}</select>
        <div class="pr"><input type="number" data-bag-pf="${j}:seconds" value="${esc(fx.seconds ?? 3)}" min="0.5" max="30" step="0.5"><span>วิ</span><button data-bag-pplay="${j}">▶ ลอง</button></div></div>`).join("")
      + (list.length > 1 ? `<button class="pall" data-bag-pplay="all">▶ ลองทุกท่าตามลำดับ</button>` : "")
      + (others.length ? `<div class="i">ผลอื่นไม่ทำงานตอนลอง: ${esc(others.join(", "))}</div>` : "");
  }
  function tcPanel(e) {
    if (!tc) return;
    const el = e.target;
    if (e.type === "click") {
      const b = el.closest && el.closest("[data-bag-pplay]"); if (!b) return;
      const v = b.dataset.bagPplay;
      tcPlay(v === "all" ? tcAnims().map(([fx]) => fx) : [tc.cmd.effects[Number(v)]].filter(Boolean));
      return;
    }
    if (el.dataset.bagPf === undefined) return;
    const [j, k] = el.dataset.bagPf.split(":");
    const fx = tc.cmd.effects[Number(j)]; if (!fx || fx.type !== "anim") return;
    if (k === "clip") fx.clips = el.value ? [el.value] : [];
    else if (k === "prop") fx.prop = el.value;
    else if (k === "seconds") { const v = Number(el.value); if (Number.isFinite(v) && v > 0) fx.seconds = Math.max(0.5, Math.min(30, v)); }
    if (e.type === "change" && k !== "seconds") tcPlay([fx]);   // เปลี่ยนท่า / ของ = เล่นให้ดูทันที
  }
  function tryCmd(cmd) {
    if (typeof A.miniPlay !== "function") { const fx = cmd.effects.find((x) => x.type === "anim"); tryAnim(fx); return; }
    blurActive();
    tc = { cmd, timer: 0 };
    const end = () => { if (tc) clearTimeout(tc.timer); tc = null; act("previewStop", {}); };
    A.miniPlay({ persistent: true, wide: true, title: "▶ ลองทั้งคำสั่ง", label: cmd.name || "", body: tcBody, onPanel: tcPanel,
      lines: [], stopLabel: "✓ เสร็จ กลับเมนู", onStop: end });
    tcPlay(tcAnims().map(([fx]) => fx));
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
    if (el.dataset.bagSt !== undefined) { const [i, k] = el.dataset.bagSt.split(":"); if (starter && starter[i]) starter[i][k] = k === "n" ? Math.max(1, Math.min(999, Math.round(Number(el.value)) || 1)) : el.value; return; }
    const owner = draftOwner();
    if (el.dataset.bagCd !== undefined && catDraft) { catDraft[el.dataset.bagCd] = el.value; return; }
    if (el.dataset.bagIt !== undefined && itemDraft) {
      itemDraft[el.dataset.bagIt] = el.value;
      if (el.dataset.bagIt === "label") { itemDraft._auto = ""; const t = $("bag-it-title"); if (t) t.textContent = el.value.trim() || itemDraft.id; }   // v1.9.1 หัวข้อเปลี่ยนตามตอนพิมพ์
      refreshItemPreview(); return;
    }
    const cmd = owner && owner.cmds && owner.cmds[editCmd];
    if (!cmd) return;
    if (el.dataset.bagCf !== undefined) {
      const k = el.dataset.bagCf;
      cmd[k] = k === "closeBag" ? el.checked : k === "name" ? el.value : Math.max(0, Math.trunc(Number(el.value) || 0));
      refreshItemPreview();
      return;
    }
    if (el.dataset.bagRf !== undefined) { setPrizeField(cmd, el); return; }   // v2.17.0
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
    if (el.id === "bag-web-q") { web.q = el.value; const r = $("bag-web-res"); if (r) r.innerHTML = webGrid(); return; }   // v1.8.0
    if (el.dataset.bagMf && markField(el)) return;   // v2.20.0
    if (AC[el.id]) { acState.hl = 0; acShow(el); return; }
    if (el.id === "bag-lib-path") { const k = el.dataset.kind; lib.paste[k] = el.value; const n = $("bag-lib-pinfo"); if (n) n.innerHTML = pasteInfo(k); return; }
    if (el.id === "bag-lib-name") { lib.pasteName[el.dataset.kind] = el.value; return; }
    if (el.id === "bag-lq") {
      const k = el.dataset.kind; lib.q[k] = el.value;
      if (lib.mode[k] === "mine") updateLibList(k);
      else { clearTimeout(libTimer); libTimer = setTimeout(() => libSearch(k), 300); }
      return;
    }
    if (el.dataset.bagHv && lib.hold) {
      const k = el.dataset.bagHv, v = Number(el.value); if (!Number.isFinite(v)) return;
      if (k.startsWith("l2.")) { lib.hold.l2 = lib.hold.l2 || { ...L2_DEF }; lib.hold.l2[k.slice(3)] = v; } else lib.hold[k] = v;   // v1.9.0 มือซ้าย
      document.querySelectorAll(`[data-bag-hv="${k}"]`).forEach((o) => { if (o !== el) o.value = v; });
      return;
    }
    if (el.dataset.bagImgnm !== undefined) { imgPick.set(el.dataset.bagImgnm, el.value); return; }   // v1.9.0
    if (el.dataset.bagWnm !== undefined) { web.picked.set(el.dataset.bagWnm, el.value); return; }
    if (el.id === "bag-img-q") { imgQ = el.value; const g = $("bag-img-grid"); if (g) g.innerHTML = imgGrid(); return; }
    setDraftField(el);
  }
  function onChange(e) {
    const el = e.target;
    if (el.dataset.bagMf && markField(el)) return true;   // v2.20.0
    if (el.id === "bag-holdpose") { act("holdPoseSave", { pose: el.value }); return true; }   // v1.9.0
    if (el.dataset.bagHl2prop !== undefined && lib.hold) { lib.hold.l2 = lib.hold.l2 || { ...L2_DEF }; lib.hold.l2.prop = el.value; return true; }
    if (el.id === "bag-web-dir") { web.dir = el.value; A.render(); return true; }
    if (el.dataset.bagAddfx !== undefined && el.value) {
      const owner = draftOwner(); const cmd = owner && owner.cmds && owner.cmds[editCmd];
      if (cmd) { cmd.effects.push(newEffect(el.value)); blurActive(); A.render(); }
      return;
    }
    setDraftField(el);
    if (/^\d+:keep$/.test(el.dataset.bagEf || "")) { A.render(); return; }   // v2.26.0 ช่อง ขยับ/ค้างนิ่ง ขึ้นเมื่อถือค้าง
    if (el.tagName === "SELECT" || el.type === "checkbox") refreshItemPreview();
  }
  function onKeyDown(e) { if (brResumeKey(e)) return true; acKey(e); }

  // ข้อมูลใหม่จากเซิร์ฟ
  function onData() {
    if (!B()) return;
    if (browse && A.isMini && typeof A.miniUpdate === "function") {   // v2.3.0 เก็บเข้าคลังแล้ว -> ✓ ในแผง
      const sig = brSigNow();   // v2.4.0 วาดใหม่เฉพาะตอนมีอะไรเปลี่ยน (ไม่ตัดการลากแถบ / ไม่ปิดรายการที่เปิดอยู่)
      if (sig !== brSig) { brSig = sig; A.miniUpdate({}); }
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
    if (name === "bag.webUpload" && data && Array.isArray(data.items)) webUpload(data.items);   // v1.8.0
    if (name === "bag.lib" && data) {
      lib.res[data.kind] = data;
      lib.pending[data.kind] = false;
      updateLibList(data.kind); updateLibFilter(data.kind);
      brLibResult(data);   // v1.9.0
    }
    if (name === "bag.libRow" && data && data.row) onLibRow(data);   // v2.20.0
    if (name === "bag.gizmo" && data) brGizmoDone(data);   // v2.15.0 ลากแกนเสร็จ
    if (name === "bag.browse" && data) browseOp(data.op);   // v1.9.0 ปุ่ม ← → ↑ จากในเกม
    if (name === "bag.saved" && data && itemDraft && itemDraft.id === data.id && A.sub(TAB_ITEMS) === "item") {   // v1.9.1 บันทึกแล้วกลับหน้าจัดหมวดหมู่
      const id = data.id; itemDraft = null; itemSel = "";
      A.setSub(TAB_ITEMS, "sort");
      setTimeout(() => { const el = document.querySelector(`[data-bag-card="${CSS.escape(id)}"]`); if (el) { el.classList.add("brlast"); el.scrollIntoView({ block: "center" }); } }, 120);
    }
    if (name === "bag.usage" && data) askDelete(data);
  }

  // v1.9.0 ยืนยันก่อนลบ (เซิร์ฟบอกมาว่าใช้อยู่ที่ไหน)
  async function askDelete(u) {
    const warn = (u.lines || []).length ? ` · ⚠️ ใช้อยู่ที่: ${u.lines.slice(0, 6).join(" · ")}${u.lines.length > 6 ? ` · และอีก ${u.lines.length - 6} รายการ` : ""}` : "";
    if (u.for === "items") {
      const ids = u.ids || []; if (!ids.length) return;
      const names = ids.map((id) => (B().catalog[id] || {}).label || id);
      const ok = await A.confirm(`ลบไอเท็ม ${ids.length} ชิ้น? (${names.slice(0, 5).join(", ")}${names.length > 5 ? " …" : ""}) จะถูกเอาออกจากทุกร้าน ของที่ผู้เล่นมีอยู่จะใช้ไม่ได้${warn}`);
      if (!ok) return;
      act("catalogDeleteMany", { ids });
      if (itemDraft && ids.includes(itemDraft.id)) { itemDraft = null; itemSel = ""; }
      sortPick = null; A.render();
    }
    if (u.for === "images") {
      const paths = u.paths || []; if (!paths.length) return;
      const ok = await A.confirm(`ลบรูป ${paths.length} รูปออกจากเซิร์ฟ? ลบแล้วกู้คืนไม่ได้${warn}`);
      if (!ok) return;
      act("imageDelete", { paths }); imgPick.clear(); A.render();
    }
  }

  // ---------------- ลงทะเบียนกับเมนู F6 ----------------
  function register() {
    const has = (...k) => !!B() && k.some((x) => P(x));
    A.registerExt({
      id: "bag",
      tabs: [
        { id: TAB_ITEMS, label: "📦 ไอเท็ม", show: () => has("catalog"), subs: [
          { id: "cat", label: "🗂️ ตั้งค่าหมวด", show: () => has("catalog"), render: () => `<div style="display:contents" data-keep-scope="cat:${esc(catDraft ? catDraft.id : "")}">${catPage()}</div>` },
          { id: "sort", label: "🧩 จัดหมวดหมู่", show: () => has("catalog"), render: sortPage },
          { id: "item", label: "🔧 ตั้งค่าไอเท็ม", show: () => has("catalog"), render: () => `<div style="display:contents" data-keep-scope="item:${esc(itemDraft ? itemDraft.id : "")}">${itemPage()}</div>` },   // v2.10.1 ค่าที่พิมพ์ค้างไม่ข้ามไปไอเท็มอื่น
        ] },
        { id: TAB_LIB, label: "🔍 ค้นหาคลัง", show: () => has("library", "catalog", "images"), subs: [
          { id: "anims", label: "🎬 ท่าทาง", show: () => has("library", "catalog"), render: () => libPage("anims") },
          { id: "props", label: "✋ ของในมือ", show: () => has("library", "catalog"), render: () => libPage("props") },
          { id: "img", label: "🖼️ รูป", show: () => has("images", "catalog"), render: imagesPage },
          { id: "webimg", label: "🌐 รูปจากเว็บ", show: () => has("images"), render: webPage },   // v1.8.0
        ] },
      ],
      subs: { settings: [{ id: "bag", label: "🎒 กระเป๋า", show: () => has("bagSettings"), render: settingsPage }] },
      logTypes: ["money", "giveMoney", "item", "give", "use", "drop", "viewBag", "catalog", "category", "library", "images"],
      playerPanel, onClick, onInput, onChange, onKeyDown, onData, onEvent,
      onPickPlayer() { viewedBag = null; drawBagView(); },
      afterRender(tab, sub) {
        // เข้าโหมดค้นจากไฟล์เกมครั้งแรก -> ค้นให้เลย
        if (tab === TAB_LIB && (sub === "anims" || sub === "props") && lib.mode[sub] === "game" && !lib.res[sub] && !lib.pending[sub]) libSearch(sub);
      },
    });
    window.PKBagExt = true;   // ให้ส่วนขยายอื่น (เช่น ฟาร์ม) รู้ว่าแท็บของกระเป๋าลงทะเบียนแล้ว
  }
  register();
})();
