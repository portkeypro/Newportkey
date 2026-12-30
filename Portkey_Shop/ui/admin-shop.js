// =====================================================================
// Portkey_Shop v1.5.0: หน้า 🏪 ร้านค้า ในเมนู ADMIN (sixski-admin v1.9.1+)
// v1.1.0 ประเภทร้าน: 🛒 ร้านขายของ / 👗 ร้านชุด (ชุดที่ขายตั้งที่หน้า 👗 ร้านชุด ของ Portkey_Clothes)
// v1.3.0 ระบบร้านเป็นดรอปดาวน์ + 🪄 ร้านไม้กายสิทธิ์ (ตั้งราคา/คำถามที่ Home › ร้านไม้กายสิทธิ์ ของ Portkey_School)
// v1.11.0 ⚖️ ตลาดกลาง: ผู้เล่นลงขายของให้กันเอง · กฎอยู่ที่ ⚙️ ตั้งค่าร้าน · ดู/ถอดของที่ ⚖️ ของในตลาด
// เมนูทางซ้าย: 🏪 ร้านค้า · 📦 เติมสต็อก · ⚖️ ของในตลาด · ⚙️ ตั้งค่าร้าน
// ทุกคำสั่งส่งไปให้เซิร์ฟเวอร์ Portkey_Shop ตรวจสิทธิ์อีกครั้ง
// =====================================================================
(() => {
  const SX = window.SX; if (!SX) return;
  const ID = "shop", BASE = "/Portkey_Shop/ui/";
  const esc = SX.esc;
  const $ = (id) => document.getElementById(id);
  const val = (id) => ($(id) ? $(id).value : "");
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const act = (type, data) => SX.act(ID, type, data || {});
  let X = null;                         // ข้อมูลจากเซิร์ฟ
  let sub = "shops", draft = null, reload = false, pending = false, newKind = "", newName = "ร้านค้าป้าแมว";
  const KINDS = [["", "🛒 ร้านขายของ"], ["clothes", "👗 ร้านชุด"], ["wand", "🪄 ร้านไม้กายสิทธิ์"], ["market", "⚖️ ตลาดกลาง"]];
  // v1.7.0 ร้านของระบบอื่น: สร้าง ย้าย ลบ เปลี่ยนชื่อที่หน้านี้ · ร้านยังเป็นของระบบเดิม คำสั่งและสิทธิ์ตรวจที่ระบบนั้น · ราคาตั้งที่หน้าของระบบนั้น
  SX.shopCenter = true;
  const OTHER = [
    { ext: "fishing", name: "🎣 ตกปลา", kinds: [["bait", "🪱 ร้านขายเหยื่อ"], ["fish", "🐟 ร้านรับซื้อปลา"], ["both", "🎣 ร้านตกปลา (เหยื่อ + รับซื้อ)"]],
      ok: () => true, list: (d) => (d.shops || []).map((s) => ({ id: s.id, name: s.name, kind: s.type, d: s.d })),
      add: (kind, name) => ["shopAdd", { type: kind, name }], move: (id) => ["shopEdit", { id, moveHere: true }], rename: (id, name) => ["shopEdit", { id, name }], del: (id) => ["shopDel", { id }], go: (id) => ["shopGo", { id }] },
    { ext: "pets", name: "🐾 สัตว์เลี้ยง", kinds: [["both", "🐾 ร้านสัตว์ (ซื้อและขาย)"], ["shop", "🏡 ร้านสัตว์ (ขายอย่างเดียว)"], ["buyer", "💰 ร้านสัตว์ (รับซื้ออย่างเดียว)"]],
      ok: (d) => !!(d.perms && d.perms.petsFarm), list: (d) => (d.npcs || []).map((n) => ({ id: n.id, name: n.name, kind: n.kind === "buyer" || n.kind === "both" ? n.kind : "shop", d: n.d })),
      add: (kind, name) => ["npcAdd", { kind, name }], move: (id) => ["npcSet", { id, here: true }], rename: (id, name) => ["npcSet", { id, name }], del: (id) => ["npcDel", { id }], go: (id) => ["npcGoto", { id }] },
  ];
  const others = () => { const E = (SX.S && SX.S.exts) || {}, D = (SX.S && SX.S.extData) || {}; return OTHER.filter((o) => E[o.ext] && D[o.ext] && o.ok(D[o.ext])).map((o) => ({ ...o, rows: o.list(D[o.ext]) })); };
  const otherOf = (v) => { const [ext, kind] = String(v || "").split(":"); const o = kind ? others().find((x) => x.ext === ext) : null; return o && o.kinds.some(([k]) => k === kind) ? { o, kind } : null; };
  const newKindOk = (v) => (otherOf(v) ? v : kindOk(v));
  const farText = (d) => (d == null ? "คนละแผนที่" : `${Math.round(d)} ม.`);
  const kindOk = (v) => (KINDS.some(([k]) => k === v) ? v : "");
  const kindSel = (cur, attr, dis) => `<select ${attr} ${dis}>${KINDS.map(([k, l]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const kindNote = (k) => (k === "clothes" ? clothesNote() : k === "wand" ? wandNote() : k === "market" ? marketNote() : "");
  const marketNote = () => `<div class="muted">ตลาดกลาง: ผู้เล่นกด E ที่ NPC แล้วซื้อ ลงขาย และรับเงินได้ · ทุกจุดเห็นของชุดเดียวกัน · ค่าธรรมเนียมและกฎตั้งที่ <b>⚙️ ตั้งค่าร้าน</b></div>${bagOld()}`;
  const bagOld = () => (X.market && !X.market.bagOk ? `<div class="dupx">⚠ ตลาดยังเปิดไม่ได้ ต้องใช้ Portkey_Bag 2.19.0 (พิมพ์ restart Portkey_Bag ที่หน้าต่างเซิร์ฟ)</div>` : "");
  const wandNote = () => `<div class="muted">ร้านไม้กายสิทธิ์: ผู้เล่นกด E ที่ NPC แล้วเปิดหน้าไม้เลือกเจ้าของ (ตอบคำถาม › ได้ไม้) · มีไม้แล้วเปิดร้านสกินไม้ · ราคา คำถาม ทรงไม้ ด้าม ตั้งที่ Home › <b>🪄 ร้านไม้กายสิทธิ์</b>${X.schoolOk ? "" : ` · <span style="color:var(--te06b6b, #e06b6b)">ยังไม่พบ Portkey_School 1.4.0 (พิมพ์ restart Portkey_School)</span>`}</div>`;
  const clothesNote = () => `<div class="muted">ร้านชุด: ผู้เล่นกด E ที่ NPC แล้วเปิดหน้าร้านชุด (ลองใส่ได้) · เลือกชุดที่ขายและราคาที่เมนูซ้าย <b>👗 ร้านชุด</b>${X.clothesOk ? "" : ` · <span style="color:var(--te06b6b, #e06b6b)">ยังไม่พบ Portkey_Clothes (พิมพ์ ensure Portkey_Clothes)</span>`}</div>`;
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const keyLabel = (k) => { k = String(k || ""); if (/^num(pad)?\d$/.test(k)) return "Num" + k.slice(-1); return k.charAt(0).toUpperCase() + k.slice(1); };
  const U = (p) => (!p || /^(https?:|fw:|\/|data:)/.test(p) ? p : ((X && X.imgBase) || "/Portkey_Bag/ui/") + p);
  const cat = () => (X && X.catalog) || {};
  // v1.5.0 ปุ่มหมวดกรองไอเท็ม (หมวดเดียวกับเมนูกระเป๋า) · "" = ทั้งหมด · แยกกล่องสินค้า / รับซื้อ
  const catF = { stock: "", buy: "" };
  const inCat = (id, cf) => !cf || (cat()[id] || {}).category === cf;

  // ---------------- ตัวช่วย ----------------
  function thumb(p, fb = "📦", size = 44) {
    return p ? `<img class="pic" src="${esc(U(p))}" data-fb="${esc(fb)}" style="width:${size}px;height:${size}px">` : `<div class="icon" style="font-size:${Math.round(size * .6)}px">${esc(fb)}</div>`;
  }
  // v1.0.1 hide = ไอเท็มที่แถวอื่นในรายการเดียวกันเลือกไปแล้ว (ไม่ซ้ำในร้าน)
  const usedBy = (list, skip) => new Set((list || []).filter((_, j) => j !== skip).map((x) => x.itemId));
  const dupRows = (list) => { const seen = new Set(), dup = new Set(); (list || []).forEach((x, i) => { if (seen.has(x.itemId)) dup.add(i); seen.add(x.itemId); }); return dup; };
  const freeItem = (list, cf = "") => { const used = usedBy(list, -1); return Object.keys(cat()).find((k) => !used.has(k) && inCat(k, cf)); };
  const itemOptions = (sel, hide, cf = "") => Object.entries(cat()).filter(([id]) => id === sel || (!(hide && hide.has(id)) && inCat(id, cf))).map(([id, it]) => `<option value="${esc(id)}" ${id === sel ? "selected" : ""}>${esc(it.icon || "")} ${esc(it.label)} (${esc(id)})</option>`).join("")
    + (sel && !cat()[sel] ? `<option value="${esc(sel)}" selected>(ไม่มีไอเท็มนี้แล้ว) ${esc(sel)}</option>` : "");
  const npcLabel = (id) => { const f = (X.npcList || []).find(([x]) => x === id); return f ? f[1] : id; };
  function npcSelect(id, current, disabled = false) {
    const list = X.npcList || [];
    const known = list.some(([x]) => x === current);
    return `<select id="${id}" data-shop-npc="${id}" ${disabled ? "disabled" : ""}>
      ${list.map(([x, label]) => `<option value="${esc(x)}" ${x === current ? "selected" : ""}>${esc(label)}</option>`).join("")}
      <option value="__custom" ${current && !known ? "selected" : ""}>กำหนดเอง...</option></select>
      <input id="${id}-custom" placeholder="รหัสตัวละคร เช่น T3TownspersonMale3" value="${current && !known ? esc(current) : ""}" style="${current && !known ? "" : "display:none"}" ${disabled ? "disabled" : ""}>`;
  }
  // v1.4.0 ร้านไม้กายสิทธิ์: NPC ตายตัวเป็นโอลิแวนเดอร์ · สร้างตัวที่เลือกไม่ได้ = บอกว่ายืนอยู่เป็นใคร
  function npcField(id, current, kind, disabled, now) {
    const warn = now && now !== (kind === "wand" ? "GerboldOllivander" : current) ? `<div class="muted" style="color:var(--te3b93c, #e3b93c)">⚠️ เกมสร้าง ${esc(npcLabel(kind === "wand" ? "GerboldOllivander" : current))} ไม่ได้ ตอนนี้ใช้ ${esc(npcLabel(now))} ยืนแทน</div>` : "";
    if (kind === "wand") return `<div class="muted" data-shop-npcfixed="1">🧙 Gerbold Ollivander (ร้านไม้กายสิทธิ์ใช้ตัวนี้เสมอ)</div>${warn}`;
    return npcSelect(id, current, disabled) + warn;
  }
  const npcValue = (id) => { const v = val(id); return v === "__custom" ? val(id + "-custom").trim() : v; };

  // ---------------- กล่องยืนยัน (ไม่ใช้ window.confirm เพราะทำให้เกมค้าง) ----------------
  function confirmBox(text) {
    return new Promise((resolve) => {
      let m = $("pks-confirm");
      if (!m) {
        m = document.createElement("div"); m.id = "pks-confirm"; m.className = "pks-modal";
        m.innerHTML = `<div class="pks-box"><div id="pks-ctext"></div><div class="pks-mrow"><button class="btn" id="pks-no">ยกเลิก</button><button class="btn d" id="pks-yes">ยืนยัน</button></div></div>`;
        document.body.appendChild(m);
      }
      $("pks-ctext").textContent = text;
      m.classList.add("show");
      const done = (v) => { m.classList.remove("show"); resolve(v); };
      $("pks-yes").onclick = () => done(true);
      $("pks-no").onclick = () => done(false);
    });
  }

  // =====================================================================
  // v1.13.0 💰 ใช้ราคาที่แนะนำ: ดูราคาเดิม → ใหม่ก่อน ติ๊กออกได้ แล้วค่อยยืนยัน
  // =====================================================================
  let recOpen = false, recLate = false; const recOff = new Set(), recShop = {};
  const recOn = () => ((X.rec && X.rec.rows) || []).filter((r) => !recOff.has(r.key));
  const recThumb = (id, fb) => { const it = cat()[id] || {}; return thumb(it.image, it.icon || fb || "📦", 30); };
  const recName = (id) => (cat()[id] || {}).label || id;
  const recKind = (k) => `<span class="pks-kind ${k}">${k === "buy" ? "รับซื้อ" : "ขาย"}</span>`;
  function recHtml() {
    const R = X.rec, n = recOn().length, plain = X.shops.filter((s) => !s.kind);
    const groups = plain.map((s) => { const l = R.rows.filter((r) => r.shop === s.id); return l.length ? `<div class="pks-sub">${esc(s.name)}</div>` + l.map((r) => `<label class="pks-rr"><input type="checkbox" data-rec-k="${esc(r.key)}" ${recOff.has(r.key) ? "" : "checked"}>${recThumb(r.itemId)}<span class="g">${esc(recName(r.itemId))}${r.note ? `<small>${esc(r.note)}</small>` : ""}</span>${recKind(r.kind)}<span class="old">${r.now}</span><span>→</span><b>${r.price}</b></label>`).join("") : ""; }).join("");
    const sel = (a) => { const k = a.kind + "|" + a.itemId, cur = recShop[k] || a.shop; return `<select data-rec-s="${esc(k)}">${plain.map((s) => `<option value="${esc(s.id)}" ${s.id === cur ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>`; };
    return `<div class="pks-box pks-rec"><div class="pks-top"><h3>💰 ใช้ราคาที่แนะนำ</h3><button class="x" data-rec="close">×</button></div>
      <div class="pks-scroll">
      ${R.old ? `<div class="dupx">⚠ ราคาอาหารยังไม่ขึ้น ต้องใช้ Portkey_Bag 2.22.0 (พิมพ์ restart Portkey_Bag ที่หน้าต่างเซิร์ฟ)</div>` : ""}${R.warn.map((w) => `<div class="dupx">⚠ ${esc(w)}</div>`).join("")}
      <h4>พร้อมใส่ราคา (${R.rows.length})${R.rows.length > 1 ? `<button class="btn alt" data-rec="all">${n === R.rows.length ? "ไม่เลือกเลย" : "เลือกทั้งหมด"}</button>` : ""}</h4>
      ${groups || `<div class="muted">${R.same ? `ราคาตรงกับที่แนะนำครบแล้ว ${R.same} รายการ` : "ยังไม่มีของที่มีราคาแนะนำในร้าน"}</div>`}${groups && R.same ? `<div class="muted">อีก ${R.same} รายการตรงกับที่แนะนำอยู่แล้ว</div>` : ""}
      ${R.add.length ? `<h4>มีไอเท็ม แต่ยังไม่อยู่ในร้าน (${R.add.length})</h4>${plain.length ? "" : `<div class="muted">ยังไม่มีร้านขายของ สร้างร้านก่อน</div>`}${R.add.map((a) => `<div class="pks-rr">${recThumb(a.itemId)}<span class="g">${esc(recName(a.itemId))}${a.note ? `<small>${esc(a.note)}</small>` : ""}</span>${recKind(a.kind)}<b>${a.price}</b>${plain.length ? `${sel(a)}<button class="btn alt" data-rec="add" data-k="${esc(a.kind)}" data-i="${esc(a.itemId)}">เพิ่มลงร้าน</button>` : ""}</div>`).join("")}` : ""}
      ${R.make.length ? `<h4>ยังไม่มีไอเท็ม (${R.make.length})</h4>${R.make.map((m) => `<div class="pks-rr"><span class="ic">${esc(m.icon)}</span><span class="g">${esc(m.label)}<small>${esc(m.use)}</small></span>${m.price ? `<b>${m.price}</b>` : ""}${m.by === "item" ? `<small class="muted">สร้างที่ กระเป๋า › ไอเท็ม ใช้รหัส ${esc(m.id)}</small>` : m.by ? `<small class="muted">พิมพ์ restart ${esc(m.by)} แล้วจะสร้างให้เอง</small>` : `<button class="btn alt" data-rec="make" data-i="${esc(m.id)}">สร้างให้</button>`}</div>`).join("")}` : ""}
      </div><div class="pks-mrow"><button class="btn alt" data-rec="close">ปิด</button><button class="btn" data-rec="ok" ${n ? "" : "disabled"}>ใส่ราคา ${n} รายการ</button></div></div>`;
  }
  function recDraw() {
    let m = $("pks-rec");
    if (!recOpen || !X || !X.rec || SX.S.page !== ID) { recOpen = false; if (m) m.classList.remove("show"); return; }
    if (!m) {
      m = document.createElement("div"); m.id = "pks-rec"; m.className = "pks-modal pks"; document.body.appendChild(m);
      m.addEventListener("click", (e) => {
        const b = e.target.closest("[data-rec]"); if (!b) { if (e.target === m) { recOpen = false; recDraw(); } return; }
        const a = b.dataset.rec;
        if (a === "close") recOpen = false;
        if (a === "all") { const all = recOn().length === X.rec.rows.length; recOff.clear(); if (all) X.rec.rows.forEach((r) => recOff.add(r.key)); }
        if (a === "add") { const k = b.dataset.k + "|" + b.dataset.i, x = X.rec.add.find((r) => r.kind + "|" + r.itemId === k); if (x) act("recAdd", { itemId: x.itemId, kind: x.kind, shop: recShop[k] || x.shop }); b.disabled = true; return; }
        if (a === "make") { act("recMake", { id: b.dataset.i }); b.disabled = true; return; }
        if (a === "ok") { act("recApply", { keys: recOn().map((r) => r.key) }); b.disabled = true; return; }
        recDraw();
      });
      m.addEventListener("change", (e) => {
        const d = e.target.dataset;
        if (d.recS) { recShop[d.recS] = e.target.value; e.target.blur(); }
        if (d.recK) { if (e.target.checked) recOff.delete(d.recK); else recOff.add(d.recK); recDraw(); }
      });
      m.addEventListener("focusout", () => setTimeout(() => { if (recLate) recDraw(); }, 0));
    }
    const a = document.activeElement; if (a && a.tagName === "SELECT" && m.contains(a)) { recLate = true; return; }   // กำลังเลือกร้านอยู่ ไม่วาดทับ
    recLate = false;
    const box = m.querySelector(".pks-scroll"), top = box ? box.scrollTop : 0;
    m.innerHTML = recHtml(); m.classList.add("show"); m.querySelector(".pks-scroll").scrollTop = top;
  }

  // =====================================================================
  // หน้า
  // =====================================================================
  function newKindSel() {
    const opt = (v, l) => `<option value="${v}" ${newKind === v ? "selected" : ""}>${l}</option>`;
    return `<select id="shop-new-kind" data-shop-newkind="1">${P("shopManage") ? KINDS.map(([k, l]) => opt(k, l)).join("") : ""}${others().map((o) => o.kinds.map(([k, l]) => opt(`${o.ext}:${k}`, l)).join("")).join("")}</select>`;
  }
  function newShopBox() {
    if (!P("shopManage") && !otherOf(newKind)) { const o = others()[0]; if (!o) return ""; newKind = `${o.ext}:${o.kinds[0][0]}`; }
    if (newKind.includes(":") && !otherOf(newKind)) newKind = "";
    const ot = otherOf(newKind), nameIn = `<div class="col"><label>ชื่อร้าน</label><input id="shop-new-name" maxlength="${ot ? 30 : 60}" value="${esc(newName)}"></div>`;
    const kind = `<div class="col"><label>ระบบร้าน</label>${newKindSel()}</div>`;
    if (ot) return `<div class="box"><h3>สร้างร้านใหม่</h3>${kind}${nameIn}
      <div class="muted">ร้านจะขึ้นตรงที่คุณยืน (หันหน้าไปทางที่ลูกค้าจะเดินมา) · หน้าตา NPC และราคา ตั้งต่อได้ที่ปุ่ม ⚙️ ตั้งค่า</div>
      <div class="row"><button class="btn" data-shop-onew="1">📍 สร้างร้านตรงที่ฉันยืน</button></div></div>`;
    return `<div class="box"><h3>สร้างร้านใหม่</h3>${kind}
          <div class="two">${nameIn}
          <div class="col"><label>NPC คนขาย</label>${npcField("shop-new-npc", "AlbieWeekes", newKind, false, "")}</div></div>
          ${kindNote(newKind)}
          <div class="row"><button class="btn" data-shop-build="create">🎮 สร้างร้านในเกม (มีเงา NPC ให้ดู)</button></div></div>`;
  }
  function otherRows() {
    return others().map((o) => o.rows.map((s) => { const at = `data-id="${esc(s.id)}" data-ext="${o.ext}"`;
      return `<tr><td><b>${esc(s.name)}</b><div class="muted">${o.name} · ${farText(s.d)}</div></td><td>${(o.kinds.find(([k]) => k === s.kind) || [0, ""])[1]}</td>
      <td class="shop-oa"><button class="btn" data-shop-oa="open" ${at} title="ราคา / รายละเอียด">⚙️ ตั้งค่า</button> <button class="btn alt" data-shop-oa="rename" ${at} title="เปลี่ยนชื่อ">✏️</button> <button class="btn alt" data-shop-oa="go" ${at} title="วาร์ปไปหน้าร้าน">ไปที่ร้าน</button> <button class="btn alt" data-shop-oa="move" ${at} title="ย้ายมาตรงที่ฉันยืน">ย้ายมานี่</button> <button class="btn bad" data-shop-oa="del" ${at}>ลบ</button></td></tr>`; }).join("")).join("");
  }
  function shopsPage() {
    if (draft) return shopPanel();
    const list = X.shops.map((s) => `<tr><td><b>${esc(s.name)}</b><div class="muted">${esc(npcLabel(s.npc))}</div></td><td>${s.kind === "market" ? "⚖️ ตลาดกลาง" : s.kind === "wand" ? "🪄 ร้านไม้กายสิทธิ์" : s.kind === "clothes" ? `👗 ร้านชุด · ${Number(s.lines) || 0} ชุด` : `${s.stock.length} รายการ${(s.buy || []).length ? ` · รับซื้อ ${s.buy.length}` : ""}`}</td>
      <td class="shop-oa"><button class="btn" data-shop-edit="${esc(s.id)}">แก้ไข</button> <button class="btn alt" data-shop-goto="${esc(s.id)}" title="วาร์ปไปหน้าร้าน">ไปที่ร้าน</button></td></tr>`).join("");
    return `<div class="box"><div class="pks-top"><h3>ร้านค้าทั้งหมด</h3>${P("shopManage") && X.rec ? `<button class="btn" data-shop-rec="1">💰 ใช้ราคาที่แนะนำ</button>` : ""}</div>
        <table><tr><th>ร้าน</th><th>สินค้า</th><th></th></tr>${list + otherRows() || `<tr><td class="muted">ยังไม่มีร้าน</td></tr>`}</table></div>
      ${newShopBox()}`;
  }
  const addBtn = (k, label, list, cf = "") => { const free = !!freeItem(list, cf), none = !Object.keys(cat()).length;
    return `<div class="row"><button class="btn alt" data-shop-${k}="1" ${free ? "" : "disabled"}>${label}</button>${!free && !none ? `<span class="muted">${cf ? "ใส่ครบทุกไอเท็มในหมวดนี้แล้ว" : "ใส่ครบทุกไอเท็มแล้ว"}</span>` : ""}</div>`; };
  // แถวปุ่มหมวด: เฉพาะหมวดที่มีไอเท็ม เรียงตามเมนูกระเป๋า · หมวดที่ไม่มีในรายการหมวด (เช่น ของเสมือน) รวมไว้ท้าย
  function catChips(box) {
    const have = new Set(Object.values(cat()).map((x) => x.category || ""));
    const list = (X.cats || []).filter((x) => have.has(x.id));
    if (!list.length) return "";
    const cf = catF[box];
    const chip = (id, label) => `<button class="pill ${cf === id ? "on" : ""}" data-shop-catf="${box}:${esc(id)}">${label}</button>`;
    return `<div class="row chips shop-cats">${chip("", "ทั้งหมด")}${list.map((x) => chip(x.id, `${esc(x.icon || "")} ${esc(x.label)}`)).join("")}</div>`;
  }
  function shopPanel() {
    const d = draft, manage = P("shopManage"), dis = manage ? "" : "disabled";
    const c = cat();
    const sDup = dupRows(d.stock);
    const lines = d.stock.map((l, i) => `<tr${sDup.has(i) ? ' class="dup"' : ""}><td>${thumb(c[l.itemId]?.image, c[l.itemId]?.icon, 28)}</td><td><select data-shop-sl="${i}:itemId" ${dis}>${itemOptions(l.itemId, usedBy(d.stock, i), catF.stock)}</select>${sDup.has(i) ? `<div class="dupx">⚠ ซ้ำกับแถวบน ลบแถวนี้ได้</div>` : ""}</td>
      <td><input type="number" min="0" data-shop-sl="${i}:price" value="${l.price}" ${dis}></td>
      <td><input type="checkbox" data-shop-sl="${i}:limited" ${l.limited ? "checked" : ""} ${dis}></td>
      <td>${l.limited ? `<input type="number" min="0" data-shop-sl="${i}:qty" value="${l.qty}" ${dis}>` : "∞"}</td>
      <td>${manage ? `<button class="btn bad" data-shop-delline="${i}">×</button>` : ""}</td></tr>`).join("");
    d.buy = d.buy || [];
    const bDup = dupRows(d.buy);
    const buyLines = d.buy.map((l, i) => `<tr${bDup.has(i) ? ' class="dup"' : ""}><td>${thumb(c[l.itemId]?.image, c[l.itemId]?.icon, 28)}</td><td><select data-shop-bl="${i}:itemId" ${dis}>${itemOptions(l.itemId, usedBy(d.buy, i), catF.buy)}</select>${bDup.has(i) ? `<div class="dupx">⚠ ซ้ำกับแถวบน ลบแถวนี้ได้</div>` : ""}</td>
      <td><input type="number" min="0" data-shop-bl="${i}:price" value="${l.price}" ${dis}></td>
      <td><input type="number" min="0" data-shop-bl="${i}:dayLimit" value="${l.dayLimit || 0}" title="0 = ไม่จำกัด" ${dis}></td>
      <td>${manage ? `<button class="btn bad" data-shop-delbuy="${i}">×</button>` : ""}</td></tr>`).join("");
    return `<div class="box"><div class="row"><button class="btn alt" data-shop-back="1">← ร้านทั้งหมด</button><h3 style="flex:1">แก้ร้าน: ${esc(d.name)}</h3></div>
      <div class="two"><div class="col"><label>ชื่อร้าน (หน้าต่างร้าน)</label><input id="shop-name" value="${esc(d.name)}" ${dis}></div>
        <div class="col"><label>NPC คนขาย</label>${npcField("shop-npc", d.npc, d.kind || "", !manage, d.npcNow || "")}</div></div>
      <div class="col"><label>ระบบร้าน</label>${kindSel(d.kind || "", 'id="shop-kind" data-shop-kind="1"', dis)}</div>${kindNote(d.kind || "")}</div>
      ${d.kind ? "" : `<div class="box"><h3>🛒 สินค้าในร้าน</h3>${catChips("stock")}
      <table><tr><th></th><th>สินค้า</th><th>ราคา</th><th>จำกัด</th><th>เหลือ</th><th></th></tr>${lines || `<tr><td colspan="6" class="muted">ยังไม่มีสินค้า</td></tr>`}</table>
      ${manage ? addBtn("addline", "+ เพิ่มสินค้าเข้าร้าน", d.stock, catF.stock) : ""}
      <div class="muted">ต้องการเติมของที่จำกัดจำนวน ใช้เมนู "เติมสต็อก" ทางซ้าย</div></div>
      <div class="box"><h3>💰 รับซื้อ</h3><div class="muted">ของที่ร้านนี้รับซื้อจากผู้เล่น (ราคาแยกจากราคาขาย) · ผู้เล่นขายได้ที่แท็บ 💰 ขาย ในหน้าร้าน</div>${catChips("buy")}
      <table><tr><th></th><th>ไอเท็ม</th><th>ราคารับซื้อ (ต่อชิ้น)</th><th>จำกัดต่อวันต่อคน (0 = ไม่จำกัด)</th><th></th></tr>${buyLines || `<tr><td colspan="5" class="muted">ร้านนี้ยังไม่รับซื้ออะไร</td></tr>`}</table>
      ${manage ? addBtn("addbuy", "+ เพิ่มของที่รับซื้อ", d.buy, catF.buy) : ""}</div>`}
      ${manage ? `<div class="row"><button class="btn" data-shop-save="1">บันทึกร้าน</button><button class="btn alt" data-shop-goto="${esc(d.id)}">ไปที่ร้าน</button><button class="btn alt" data-shop-build="move">🎮 ย้ายร้านในเกม</button>
      <span style="flex:1"></span><button class="btn bad" data-shop-del="${esc(d.id)}">ลบร้าน</button></div>` : ""}`;
  }
  function stockPage() {
    const rows = X.shops.flatMap((s) => (s.stock || []).map((l) => ({ s, l }))).filter((x) => x.l.limited);
    const c = cat();
    return `<div class="box"><h3>เติมสต็อก</h3><div class="muted">ของที่จำกัดจำนวนจากทุกร้าน · สีแดง = หมดแล้ว · ทุกครั้งที่เติมจะบันทึกลง log</div>
      <table><tr><th>ร้าน</th><th></th><th>สินค้า</th><th>เหลือ</th><th>เติม</th></tr>${rows.map(({ s, l }) => `<tr>
        <td>${esc(s.name)}</td><td>${thumb(c[l.itemId]?.image, c[l.itemId]?.icon, 28)}</td><td>${esc(c[l.itemId]?.label || l.itemId)}</td>
        <td class="${l.qty <= 0 ? "out" : ""}">${l.qty}</td>
        <td><div class="row" style="flex-wrap:nowrap"><input type="number" min="1" value="10" id="shop-rs-${esc(s.id)}-${esc(l.itemId)}" style="width:70px"><button class="btn" data-shop-restock="${esc(s.id)}|${esc(l.itemId)}">เติม</button></div></td></tr>`).join("")
        || `<tr><td colspan="5" class="muted">ยังไม่มีสินค้าที่จำกัดจำนวน (ติ๊ก "จำกัด" ในหน้าแก้ร้าน)</td></tr>`}</table></div>`;
  }
  function settingsPage() {
    const s = X.settings;
    return `<div class="box"><h3>⚙️ ตั้งค่าร้าน</h3>
      <div class="two"><div class="col"><label>ปุ่มเปิดร้าน (ยืนใกล้ NPC แล้วกด)</label><input id="shop-set-key" value="${esc(s.key)}" maxlength="10"></div>
        <div class="col"><label>ระยะซื้อของที่ร้าน (เมตร)</label><input id="shop-set-range" type="number" min="1" max="30" step="0.5" value="${esc(s.shopRangeM)}"></div></div>
      <div class="row"><button class="btn" data-shop-setsave="1">บันทึก</button></div></div>${marketBox()}`;
  }
  // ---------------- v1.11.0 ⚖️ ตลาดกลาง ----------------
  let mkt = null;   // ร่างที่กำลังแก้ (ไม่หายตอนข้อมูลใหม่เข้ามา)
  const mktOf = () => { if (!mkt) { const { bagOk, ...m } = X.market; mkt = clone(m); } return mkt; };
  const MKF = [["fee", "ค่าวาง (% ของราคารวม ไม่คืน)", 0, 50, .1], ["feeMin", "ค่าวางขั้นต่ำ", 0, 1000000, 1], ["cut", "หักตอนขายได้ (%)", 0, 50, .1], ["days", "วางขายได้ (วัน)", 1, 30, 1], ["slots", "ลงขายได้คนละ (รายการ)", 1, 50, 1]];
  function mkExample() {
    const m = mktOf(), t = 1000, fee = Math.max(Number(m.feeMin) || 0, Math.ceil(t * (Number(m.fee) || 0) / 100)), cut = Math.floor(t * (Number(m.cut) || 0) / 100);
    return `ตัวอย่าง ขาย 10 ชิ้น ชิ้นละ 100: จ่ายค่าวาง ${fee} · หักตอนขายได้ ${cut} · คนขายเหลือ ${t - fee - cut} ${esc(X.currency)}`;
  }
  function marketBox() {
    if (!X.market) return "";
    const m = mktOf(), c = cat(), dup = dupRows(m.rules);
    const rows = m.rules.map((r, i) => `<tr${dup.has(i) ? ' class="dup"' : ""}><td>${thumb(c[r.itemId]?.image, c[r.itemId]?.icon, 28)}</td><td><select data-shop-mr="${i}:itemId">${itemOptions(r.itemId, usedBy(m.rules, i))}</select></td>
      <td><input type="number" min="0" data-shop-mr="${i}:lo" value="${r.lo || ""}" placeholder="ไม่กำหนด" ${r.ban ? "disabled" : ""}></td><td><input type="number" min="0" data-shop-mr="${i}:hi" value="${r.hi || ""}" placeholder="ไม่กำหนด" ${r.ban ? "disabled" : ""}></td>
      <td><input type="checkbox" data-shop-mr="${i}:ban" ${r.ban ? "checked" : ""}></td><td><button class="btn bad" data-shop-mrdel="${i}">×</button></td></tr>`).join("");
    return `<div class="box"><h3>⚖️ ตลาดกลาง</h3>${bagOld()}
      <div class="row"><button class="pill ${m.on ? "on" : ""}" data-shop-mkon="1">${m.on ? "เปิดตลาดอยู่" : "ปิดตลาดอยู่"}</button><span class="muted">ปิด = ลงขายและซื้อไม่ได้ แต่ยังรับเงินและรับของคืนได้</span></div>
      <div class="two">${MKF.map(([k, l, lo, hi, st]) => `<div class="col"><label>${l}</label><input type="number" min="${lo}" max="${hi}" step="${st}" data-shop-mf="${k}" value="${esc(m[k])}"></div>`).join("")}</div>
      <div class="muted" id="shop-mk-ex">${mkExample()}</div>
      <h3>ราคาและของห้ามขาย</h3><div class="muted">ไอเท็มที่ไม่อยู่ในตารางขายได้ทุกราคา · ของที่ตั้งว่าให้คนอื่นไม่ได้ ห้ามขายให้เอง</div>
      <table><tr><th></th><th>ไอเท็ม</th><th>ต่ำสุดต่อชิ้น</th><th>สูงสุดต่อชิ้น</th><th>ห้ามขาย</th><th></th></tr>${rows || `<tr><td colspan="6" class="muted">ยังไม่ได้กำหนด</td></tr>`}</table>
      ${addBtn("mradd", "+ เพิ่มไอเท็ม", m.rules)}
      <div class="row"><button class="btn" data-shop-mksave="1">บันทึกตลาดกลาง</button></div></div>`;
  }
  let mkSaved = false, mkTab = "live", mkQ = "";
  const mkLeft = (ms) => { const m = Math.ceil(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return m <= 0 ? "หมดเวลา" : d ? `เหลือ ${d} วัน ${h} ชม.` : h ? `เหลือ ${h} ชม.` : `เหลือ ${m} นาที`; };
  const mkTime = (t) => { const d = new Date(t), z = (n) => String(n).padStart(2, "0"); return `${d.getDate()}/${d.getMonth() + 1} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  const MKL = { list: ["ลงขาย", (x) => `${x.who} จ่ายค่าวาง`], sale: ["ขายได้", (x) => `${x.who} ขายให้ ${x.to || "?"}`], expire: ["หมดเวลา", (x) => `รอ ${x.who} รับคืน`], back: ["รับของคืน", (x) => x.who], down: ["ถอดออก", (x) => `ของ ${x.who} โดย ${x.to || "?"}`], claim: ["รับเงิน", (x) => x.who] };
  function marketRows() {
    const c = cat(), q = mkQ.trim().toLowerCase(), hit = (...a) => !q || a.some((x) => String(x || "").toLowerCase().includes(q));
    const none = `<tr><td colspan="5" class="muted">ไม่เจอรายการ</td></tr>`;
    if (mkTab === "log") return `<tr><th>เวลา</th><th>รายการ</th><th>ผู้เล่น</th><th>เงิน</th></tr>` + ((X.marketLog || []).filter((x) => hit(x.label, x.who, x.to)).map((x) => `<tr><td>${mkTime(x.t)}</td><td>${(MKL[x.type] || [x.type])[0]} ${esc(x.label)}${x.n ? ` ×${x.n}` : ""}</td><td>${esc(MKL[x.type] ? MKL[x.type][1](x) : x.who)}</td><td>${x.v || "-"}</td></tr>`).join("") || none);
    return `<tr><th></th><th>ของ</th><th>ราคา / เหลือ</th><th>เวลา</th><th></th></tr>` + ((X.marketList || []).filter((l) => hit((c[l.itemId] || {}).label, l.who)).map((l) => `<tr><td>${thumb(c[l.itemId]?.image, c[l.itemId]?.icon, 32)}</td><td><b>${esc(c[l.itemId]?.label || l.itemId)}</b><div class="muted">${esc(l.who)}</div></td><td>${l.p} / ชิ้น<div class="muted">เหลือ ${l.n} ชิ้น</div></td><td>${l.down ? "ถอดออกแล้ว" : mkLeft(l.left)}</td>
      <td class="shop-oa">${l.down ? "" : `<button class="btn bad" data-shop-mkdown="${l.id}">ถอดออก</button>`}</td></tr>`).join("") || none);
  }
  function marketPage() {
    return `<div class="box"><h3>⚖️ ของในตลาด</h3>
      <div class="row"><button class="pill ${mkTab === "live" ? "on" : ""}" data-shop-mktab="live">วางขายอยู่ (${(X.marketList || []).length})</button><button class="pill ${mkTab === "log" ? "on" : ""}" data-shop-mktab="log">ประวัติ</button>
        <input id="shop-mk-q" placeholder="ค้นหาชื่อของหรือผู้เล่น" value="${esc(mkQ)}" style="flex:1"></div>
      <table id="shop-mk-rows">${marketRows()}</table>
      <div class="muted">ถอดออกแล้วของรอคนขายรับคืนที่แท็บของฉัน ค่าวางไม่คืน · ประวัติเก็บ 100 รายการล่าสุด</div></div>`;
  }
  const SUBS = [
    { id: "shops", label: "🏪 ร้านค้า", show: () => P("shopManage") || P("restock"), render: shopsPage },
    { id: "stock", label: "📦 เติมสต็อก", show: () => P("restock"), render: stockPage },
    { id: "market", label: "⚖️ ของในตลาด", show: () => P("shopManage") && !!X.market, render: marketPage },
    { id: "settings", label: "⚙️ ตั้งค่าร้าน", show: () => P("shopSettings"), render: settingsPage },
  ];
  function pageHtml() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (!X.bagOk) return `<div class="empty">ร้านปิดอยู่: ไม่พบ Portkey_Bag 2.1.0<br><span class="muted">พิมพ์ ensure Portkey_Bag ที่หน้าต่างเซิร์ฟ</span></div>`;
    const subs = SUBS.filter((s) => s.show());
    if (!subs.length) return `<div class="empty">คุณไม่มีสิทธิ์ในหน้านี้</div>`;
    if (!subs.some((s) => s.id === sub)) sub = subs[0].id;
    const cur = subs.find((s) => s.id === sub);
    let body = "";
    try { body = cur.render(); } catch (e) { body = `<div class="box">แสดงหน้านี้ไม่ได้: ${esc(e.message)}</div>`; console.error(e); }
    return `<div class="pkb pks"><div class="subwrap"><div class="side">${subs.map((s) => `<button data-shop-sub="${esc(s.id)}" class="${s.id === cur.id ? "on" : ""}">${esc(s.label)}</button>`).join("")}</div>
      <div class="subpage">${body}</div></div></div>`;
  }
  function render() {
    if (!X || SX.S.page !== ID) return;
    const c = $("content"); if (!c) return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && c.contains(a)) { pending = true; return; }
    pending = false;
    const scroll = c.scrollTop;
    c.innerHTML = pageHtml();
    c.scrollTop = scroll;
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (pending) render(); }, 0));

  // =====================================================================
  // ปุ่ม / ช่องกรอก
  // =====================================================================
  async function onClick(e) {
    const b = e.target.closest("button");
    if (!b) return false;
    const d = b.dataset;
    if (!Object.keys(d).some((k) => k.startsWith("shop"))) return false;
    if (d.shopSub) { sub = d.shopSub; draft = null; mkt = null; render(); if (sub === "market") act("marketView"); return true; }
    if (d.shopMkon) { mktOf().on = !mktOf().on; render(); return true; }
    if (d.shopMradd) { const m = mktOf(), first = freeItem(m.rules); if (first) m.rules.push({ itemId: first, lo: 0, hi: 0, ban: false }); render(); return true; }
    if (d.shopMrdel) { mktOf().rules.splice(Number(d.shopMrdel), 1); render(); return true; }
    if (d.shopMksave) { mkSaved = true; act("marketSave", mktOf()); return true; }
    if (d.shopMktab) { mkTab = d.shopMktab; render(); act("marketView"); return true; }
    if (d.shopMkdown) { const l = (X.marketList || []).find((x) => x.id === Number(d.shopMkdown)); if (l && await confirmBox(`ถอด ${(cat()[l.itemId] || {}).label || l.itemId} ของ ${l.who} ออกจากตลาด? ของจะรอคนขายรับคืน`)) act("marketDown", { id: l.id }); return true; }
    if (d.shopEdit) { const s = X.shops.find((x) => x.id === d.shopEdit); if (s) { draft = clone(s); catF.stock = catF.buy = ""; render(); } return true; }
    if (d.shopRec) { recOff.clear(); recOpen = true; recDraw(); return true; }
    if (d.shopGoto) { act("shopGoto", { id: d.shopGoto }); return true; }
    if (d.shopBack) { draft = null; render(); return true; }
    if (d.shopBuild) {
      const move = d.shopBuild === "move";
      const name = move ? draft.name : val("shop-new-name").trim() || "ร้านค้า";
      const k = X.buildKeys || {};
      act("shopBuild", move ? { mode: "move", id: draft.id } : { mode: "create", name, npc: npcValue("shop-new-npc"), kind: newKind });
      SX.toast(`${move ? "ย้ายร้าน" : "สร้างร้าน"}: เดินไปจุดที่ต้องการ กด ${keyLabel(k.add || "num0")} วาง · กด ${keyLabel(X.menuKey || "home")} ยกเลิก`);
      return true;
    }
    if (d.shopOnew) {
      const ot = otherOf(newKind), name = val("shop-new-name").trim();
      if (ot) SX.act(ot.o.ext, ...ot.o.add(ot.kind, name));
      return true;
    }
    if (d.shopOa) {
      const o = others().find((x) => x.ext === d.ext), s = o && o.rows.find((x) => x.id === d.id); if (!s) return true;
      const send = (a) => SX.act(o.ext, ...a);
      if (d.shopOa === "open") { SX.openShop = { ext: o.ext, id: s.id }; SX.go(o.ext); }
      if (d.shopOa === "go") send(o.go(s.id));
      if (d.shopOa === "rename") SX.askText("ชื่อร้าน", "ไม่เกิน 30 ตัว", s.name, (t) => { if (!String(t || "").trim()) return false; send(o.rename(s.id, t)); }, { value: s.name, max: 30, ok: "บันทึก" });
      if (d.shopOa === "move" && await confirmBox(`ย้ายร้าน ${s.name} มาตรงที่คุณยืน?`)) send(o.move(s.id));
      if (d.shopOa === "del" && await confirmBox(`ลบร้าน ${s.name}? NPC จะหายไปด้วย`)) send(o.del(s.id));
      return true;
    }
    if (d.shopCatf !== undefined) { const i = d.shopCatf.indexOf(":"), box = d.shopCatf.slice(0, i), id = d.shopCatf.slice(i + 1); if (box in catF) { catF[box] = catF[box] === id ? "" : id; render(); } return true; }
    if (d.shopAddline) { const first = freeItem(draft.stock, catF.stock); if (!first) { SX.toast(Object.keys(cat()).length ? "ใส่ครบทุกไอเท็มแล้ว" : "ยังไม่มีไอเท็ม สร้างที่ 🎒 กระเป๋า › 📦 ไอเท็ม ก่อน", false); return true; } draft.stock.push({ itemId: first, price: 10, limited: false, qty: 0 }); render(); return true; }
    if (d.shopAddbuy) {
      const first = freeItem(draft.buy, catF.buy);
      if (!first) { SX.toast("ใส่ครบทุกไอเท็มแล้ว", false); return true; }
      (draft.buy = draft.buy || []).push({ itemId: first, price: 5, dayLimit: 0 }); render(); return true;
    }
    if (d.shopDelbuy) { draft.buy.splice(Number(d.shopDelbuy), 1); render(); return true; }
    if (d.shopDelline) { draft.stock.splice(Number(d.shopDelline), 1); render(); return true; }
    if (d.shopSave) { reload = true; act("shopEdit", { id: draft.id, name: val("shop-name"), kind: draft.kind || "", npc: npcValue("shop-npc"), stock: draft.stock, buy: draft.buy || [] }); return true; }
    if (d.shopDel) { if (await confirmBox(`ลบร้าน ${draft ? draft.name : ""}? NPC จะหายไปด้วย`)) { act("shopDelete", { id: d.shopDel }); draft = null; } return true; }
    if (d.shopRestock) {
      const [sid, itemId] = d.shopRestock.split("|");
      act("shopRestock", { id: sid, itemId, add: Number(val(`shop-rs-${sid}-${itemId}`)) });
      return true;
    }
    if (d.shopSetsave) { act("settingsSave", { key: val("shop-set-key"), shopRangeM: Number(val("shop-set-range")) }); return true; }
    return true;
  }
  function onInput(e) {
    const el = e.target;
    if (el.id === "shop-new-name") newName = el.value;
    if (el.id === "shop-mk-q") { mkQ = el.value; const t = $("shop-mk-rows"); if (t) t.innerHTML = marketRows(); return; }
    if (el.dataset.shopMf) { mktOf()[el.dataset.shopMf] = el.value === "" ? "" : Number(el.value); const x = $("shop-mk-ex"); if (x) x.innerHTML = mkExample(); return; }
    if (el.dataset.shopMr && el.type === "number") { const [i, k] = el.dataset.shopMr.split(":"); const r = mktOf().rules[Number(i)]; if (r) r[k] = Number(el.value) || 0; return; }
    if (!draft) return;
    if (el.id === "shop-name") draft.name = el.value;
    if (el.id === "shop-npc-custom") draft.npc = el.value.trim();
  }
  function onChange(e) {
    const el = e.target;
    if (el.dataset.shopMr && el.type !== "number") { const [i, k] = el.dataset.shopMr.split(":"); const r = mktOf().rules[Number(i)]; if (r) r[k] = k === "ban" ? el.checked : el.value; el.blur(); render(); return; }
    if (draft && el.dataset.shopKind) { draft.kind = kindOk(el.value); el.blur(); render(); return; }
    if (el.dataset.shopNewkind) { newName = val("shop-new-name") || newName; newKind = newKindOk(el.value); el.blur(); render(); return; }
    if (draft && el.dataset.shopSl) {
      const [i, k] = el.dataset.shopSl.split(":");
      draft.stock[Number(i)][k] = el.type === "checkbox" ? el.checked : (k === "itemId" ? el.value : Number(el.value));
      if (k === "limited" || k === "itemId") { el.blur(); render(); }
    }
    if (draft && el.dataset.shopBl) {
      const [i, k] = el.dataset.shopBl.split(":");
      draft.buy[Number(i)][k] = k === "itemId" ? el.value : Number(el.value);
      if (k === "itemId") { el.blur(); render(); }
    }
    if (el.dataset.shopNpc) {
      const c = $(el.dataset.shopNpc + "-custom"); if (c) c.style.display = el.value === "__custom" ? "" : "none";
      if (el.id === "shop-npc" && draft && el.value !== "__custom") draft.npc = el.value;
    }
  }

  const inPage = (e) => !!(e.target && e.target.closest && e.target.closest("#content") && SX.S.page === ID);
  SX.registerPage(ID, {
    also: OTHER.map((o) => o.ext), draw: () => render(),
    render() { return pageHtml(); },
    click(e) { if (!inPage(e)) return false; const b = e.target.closest && e.target.closest("button"); if (!b || !Object.keys(b.dataset).some((k) => k.startsWith("shop"))) return false; onClick(e); return true; },
    input(e) { if (!inPage(e)) return false; onInput(e); return true; },
    change(e) { if (!inPage(e)) return false; onChange(e); return true; },
    data(d) {
      const first = !X;
      X = d;
      if (mkSaved) { mkSaved = false; mkt = null; }   // บันทึกแล้ว = ใช้ค่าที่เซิร์ฟเก็บจริง
      if (draft) {
        const s = (X.shops || []).find((x) => x.id === draft.id);
        if (!s) draft = null; else if (reload) draft = clone(s);
        reload = false;
      }
      if (recOpen) recDraw();
      if (first) return true;
      render();
      return false;
    },
  });
  // รูปโหลดไม่ได้ -> ใช้อีโมจิแทน
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("pic") || !img.closest(".pks")) return;
    const dv = document.createElement("div"); dv.className = "icon"; dv.textContent = img.dataset.fb || "📦"; img.replaceWith(dv);
  }, true);
})();
