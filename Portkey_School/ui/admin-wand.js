// =====================================================================
// Portkey_School v1.0.0: หน้า "ร้านไม้กายสิทธิ์" ในเมนู Home (sixski-admin)
//   📍 จุดร้าน · 🪄 รายการไม้ · ⚙️ กติกา · 👥 ใครมีไม้
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "wand";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  const $ = (id) => document.getElementById(id);
  let X = null, tab = "shop", sel = null, q = "";
  const opt = (v, cur, label) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(label)}</option>`;
  const text = (w) => `ไม้${w.wood} แกน${w.core} ${w.len} นิ้ว${w.flex ? ` ${w.flex}` : ""}`;
  const cn = (c) => (c === "s" ? X.sName : X.gName);
  const img = (p) => (!p ? "" : /^(https?:|data:|\/)/.test(p) ? p : (X.base || "/Portkey_Bag/ui/") + p);

  const tabs = () => `<div class="tabs">${[["shop", "📍 จุดร้าน"], ["list", "🪄 รายการไม้"], ["rule", "⚙️ กติกา"], ["own", `👥 ใครมีไม้ (${X.owners.length})`]]
    .map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-wd="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  function shopTab() {
    const s = X.shop;
    return `<div class="sch-card"><div class="sch-h">จุดร้าน</div>
      <div class="sch-row"><span class="sch-lb">ชื่อร้าน</span><input class="in" id="wd-name" value="${esc(s.name)}" style="flex:1"></div>
      <div class="sch-row"><span class="sch-lb">ตำแหน่ง</span><span class="sch-tag">${s.set ? `X ${s.x} · Y ${s.y} · Z ${s.z}` : "ยังไม่ได้ตั้ง"}</span><button class="btn sm" data-wd="here">📍 ใช้จุดที่ฉันยืน</button></div>
      <div class="sch-row"><span class="sch-lb">แบบ</span><select id="wd-kind">${opt("npc", s.kind, "มี NPC คนขาย")}${opt("desk", s.kind, "โต๊ะกด F (ไม่มีคน)")}</select>
        <select id="wd-npc">${X.npcs.map(([id, l]) => opt(id, s.npc, l)).join("")}</select></div>
      <div class="sch-row"><span class="sch-lb">ระยะกด F</span><input class="in" type="number" min="1" max="10" step="0.5" id="wd-r" value="${esc(s.radiusM)}" style="width:80px"> เมตร
        <label class="sch-mu" style="margin-left:10px"><input type="checkbox" id="wd-on" ${s.on ? "checked" : ""}> เปิดร้าน</label></div>
      <div class="sch-row" style="justify-content:flex-end"><button class="btn p" data-wd="saveShop">💾 บันทึก</button></div>
      <div class="sch-mu">ผู้เล่นเดินไปที่ร้าน เห็นป้าย "F ร้าน ${esc(s.name)}" แล้วกด F${X.links.bag ? "" : ` · <b style="color:#e3b93c">ไม่เจอกระเป๋า (Portkey_Bag 2.7.0+) ไม้จะไม่ขึ้นในกระเป๋า</b>`}</div></div>`;
  }
  function listTab() {
    const cards = X.wands.map((w) => `<div class="sch-wand ${sel === w.id ? "on" : ""}" data-wd="sel" data-v="${esc(w.id)}">${w.image ? `<img src="${esc(img(w.image))}" alt="">` : `<span class="sch-ic">🪄</span>`}
      <div style="flex:1"><b>${esc(text(w))}</b></div><span class="sch-tag">${esc(w.price)} ${esc(cn(w.cur))}</span></div>`).join("") || `<div class="sch-mu">ยังไม่มีไม้</div>`;
    const w = X.wands.find((x) => x.id === sel) || (sel === "new" ? { id: "", wood: "", core: X.cores[0], len: 11, flex: "", price: 7, cur: "g", image: "" } : null);
    const s = q.trim().toLowerCase();
    const lib = (X.lib || []).filter((x) => !s || `${x.name} ${x.path}`.toLowerCase().includes(s)).slice(0, 300);
    const ed = w ? `<div class="sch-card"><div class="sch-h">${w.id ? "แก้ไขไม้" : "ไม้ใหม่"}</div>
      <div class="sch-row"><span class="sch-lb">ชนิดไม้</span><input class="in" id="wd-wood" value="${esc(w.wood)}" placeholder="เช่น โอ๊ก"></div>
      <div class="sch-row"><span class="sch-lb">แกน</span><select id="wd-core">${X.cores.map((c) => opt(c, w.core, c)).join("")}</select></div>
      <div class="sch-row"><span class="sch-lb">ความยาว</span><input class="in" type="number" step="0.25" min="5" max="20" id="wd-len" value="${esc(w.len)}" style="width:90px"> นิ้ว</div>
      <div class="sch-row"><span class="sch-lb">ความยืดหยุ่น</span><input class="in" id="wd-flex" value="${esc(w.flex)}" placeholder="เช่น ค่อนข้างยืดหยุ่น"></div>
      <div class="sch-row"><span class="sch-lb">ราคา</span><input class="in" type="number" min="0" id="wd-price" value="${esc(w.price)}" style="width:90px"><select id="wd-cur">${opt("g", w.cur, X.gName)}${opt("s", w.cur, X.sName)}</select></div>
      <div class="sch-row"><span class="sch-lb">รูปในกระเป๋า</span><select id="wd-img" style="flex:1">${opt("", w.image, "ไม่มีรูป (ใช้ 🪄)")}${lib.map((x) => opt(x.path, w.image, x.name)).join("")}</select></div>
      <div class="sch-row"><input class="in" id="wd-q" placeholder="🔍 ค้นหารูปในคลังกระเป๋า" value="${esc(q)}" style="flex:1" autocomplete="off"></div>
      <div class="sch-row" style="justify-content:flex-end">${w.id ? `<button class="btn d sm" data-wd="del" data-v="${esc(w.id)}">🗑 เอาออกจากร้าน</button>` : ""}<button class="btn p" data-wd="save" data-v="${esc(w.id)}">💾 บันทึก</button></div>
      <div class="sch-mu">แก้ไม้แล้ว คนที่ซื้อไปก่อนหน้ายังได้ไม้แบบเดิม · เพิ่มรูปเข้าคลังที่ ADMIN › 🎒 กระเป๋า › คลังรูป</div></div>` : `<div class="sch-card sch-mu">กดไม้ทางซ้ายเพื่อแก้ไข</div>`;
    return `<div class="sch-cols"><div><div class="sch-card">${cards}<div class="sch-row"><button class="btn" data-wd="sel" data-v="new">＋ เพิ่มไม้</button></div></div></div><div>${ed}</div></div>`;
  }
  function ruleTab() {
    const r = X.rule;
    return `<div class="sch-card"><div class="sch-h">วิธีได้ไม้</div>
      <label class="sch-ln"><input type="radio" name="wd-mode" value="buy" ${r.mode === "buy" ? "checked" : ""}> ผู้เล่นเลือกซื้อเอง (ราคาตามไม้แต่ละอัน)</label>
      <label class="sch-ln"><input type="radio" name="wd-mode" value="random" ${r.mode === "random" ? "checked" : ""}> ไม้เลือกเจ้าของ (สุ่มจากรายการไม้) ราคา
        <input class="in" type="number" min="0" id="wd-rp" value="${esc(r.randomPrice)}" style="width:80px"><select id="wd-rc">${opt("g", r.randomCur, X.gName)}${opt("s", r.randomCur, X.sName)}</select></label></div>
      <div class="sch-card"><div class="sch-h">กติกา</div>
      <div class="sch-mu">มีไม้ได้ 1 อันต่อตัวละคร · เป็นของเฉพาะตัว ให้คนอื่นหรือทิ้งไม่ได้</div>
      <label class="sch-ln"><input type="checkbox" id="wd-ns" ${r.needForSorting ? "checked" : ""}> ต้องมีไม้ก่อนเข้าพิธีคัดสรรบ้าน${X.links.dorm ? "" : ` <b style="color:#e3b93c">(ต้องใช้ Portkey_Dormitory 0.3.42+)</b>`}</label>
      <label class="sch-ln"><input type="checkbox" id="wd-ne" ${r.needForEnroll ? "checked" : ""}> ต้องมีไม้ก่อนลงทะเบียนเรียน</label>
      <div class="sch-row" style="justify-content:flex-end"><button class="btn p" data-wd="saveRule">💾 บันทึก</button></div></div>`;
  }
  function ownTab() {
    const rows = X.owners.map((o) => `<tr><td>${esc(o.name)}</td><td>${esc(o.wand)}</td><td><button class="btn sm d" data-wd="take" data-key="${esc(o.key)}" data-name="${esc(o.name)}">เอาไม้คืน</button></td></tr>`).join("")
      || `<tr><td colspan="3" class="sch-mu">ยังไม่มีใครมีไม้</td></tr>`;
    return `<div class="sch-card"><table class="sch-t"><tr><th>นักเรียน</th><th>ไม้</th><th></th></tr>${rows}</table>
      <div class="sch-mu">เอาไม้คืน = ไม้หายจากกระเป๋า และซื้อใหม่ได้ (ใช้แก้กรณีซื้อผิด) · ไม่คืนเงิน</div></div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="sch">${tabs()}${tab === "list" ? listTab() : tab === "rule" ? ruleTab() : tab === "own" ? ownTab() : shopTab()}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-wd]");
    if (!el || el.disabled) return false;
    const d = el.dataset, a = d.wd;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "here") { act("shopHere", {}); return true; }
    if (a === "saveShop") { act("saveShop", { name: $("wd-name").value, kind: $("wd-kind").value, npc: $("wd-npc").value, radiusM: Number($("wd-r").value), on: $("wd-on").checked }); return true; }
    if (a === "sel") { sel = d.v; q = ""; SX.renderAll(); return true; }
    if (a === "save") {
      act("saveWand", { id: d.v, wood: $("wd-wood").value, core: $("wd-core").value, len: Number($("wd-len").value), flex: $("wd-flex").value,
        price: Number($("wd-price").value), cur: $("wd-cur").value, image: $("wd-img").value });
      if (!d.v) sel = null;
      return true;
    }
    if (a === "del") { SX.askText("เอาไม้ออกจากร้าน", "คนที่ซื้อไปแล้วยังมีไม้อยู่", null, () => { act("delWand", { id: d.v }); sel = null; }, { ok: "เอาออก", danger: true }); return true; }
    if (a === "saveRule") {
      const m = document.querySelector('input[name="wd-mode"]:checked');
      act("saveRule", { mode: m ? m.value : "buy", randomPrice: Number($("wd-rp").value), randomCur: $("wd-rc").value, needForSorting: $("wd-ns").checked, needForEnroll: $("wd-ne").checked });
      return true;
    }
    if (a === "take") { SX.askText("เอาไม้คืน", `เอาไม้ของ ${d.name} คืน? (ไม่คืนเงิน)`, null, () => act("takeWand", { key: d.key }), { ok: "เอาคืน", danger: true }); return true; }
    return false;
  }
  function input(e) {
    const t = e.target;
    if (t && t.id === "wd-q") {
      // จำค่าที่พิมพ์ในฟอร์มไว้ก่อนวาดใหม่ (ค้นรูป)
      const keep = {}; for (const k of ["wd-wood", "wd-core", "wd-len", "wd-flex", "wd-price", "wd-cur"]) { const el = $(k); if (el) keep[k] = el.value; }
      q = t.value; SX.renderAll();
      for (const [k, v] of Object.entries(keep)) { const el = $(k); if (el) el.value = v; }
      const el = $("wd-q"); if (el) { try { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } catch { /* ไม่เป็นไร */ } }
      return true;
    }
    return false;
  }
  SX.registerPage(ID, { render, click, input, data(d) { X = d; if (sel && sel !== "new" && !X.wands.some((w) => w.id === sel)) sel = null; return true; } });
})();
