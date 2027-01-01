// =====================================================================
// Portkey_studenid v1.11.0 (ตำแหน่ง Student / Prefect · บัตรอาจารย์จากสมุด): หน้า "บัตรนักเรียน" ในเมนู Home (sixski-admin v1.9.1+)
//   🎓 จัดชั้นปี   : รายชื่อนักเรียนทั้งหมด (รวมออฟไลน์) ค้นหา/กรอง ติ๊กหลายคน แล้วตั้งชั้นปีทีเดียว
//   ⚙️ ตั้งค่าบัตร : รูปบัตรในกระเป๋า 4 บ้าน · ตำแหน่ง 9 ช่อง · ขนาดบัตร · 👁 ลองดูบนจอ · ระยะโชว์บัตร · แจกบัตรอัตโนมัติ
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "studenid";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  const PAGE = 15;
  const CLS = { Gryffindor: "gry", Ravenclaw: "rav", Hufflepuff: "huf", Slytherin: "sly", Professor: "prof" };
  const ROLE = { student: "Student", prefect: "Prefect", professor: "Professor" };
  const role = (c) => c.role === "professor" ? `<span class="sid-tag sid-prof">🎓 Professor</span>` : c.role === "prefect" ? `<span class="sid-tag sid-pre">⭐ Prefect</span>` : `<span class="sid-mu">Student</span>`;
  const students = () => X.list.filter((c) => c.role !== "professor");   // v1.10.0 จัดชั้นปีเฉพาะนักเรียน
  const yearLabel = (y) => (Number(y) >= 8 ? "จบแล้ว" : `Year ${y}`);
  const tag = (h) => (h ? `<span class="sid-tag sid-${CLS[h] || "none"}">${esc(h)}</span>` : `<span class="sid-tag sid-none">ยังไม่มีบ้าน</span>`);
  const POS = [["tl", "↖ ซ้ายบน"], ["tc", "⬆ บนกลาง"], ["tr", "↗ ขวาบน"], ["ml", "⬅ ซ้ายกลาง"], ["mc", "⏺ กลางจอ"], ["mr", "➡ ขวากลาง"], ["bl", "↙ ซ้ายล่าง"], ["bc", "⬇ ล่างกลาง"], ["br", "↘ ขวาล่าง"]];

  let X = null, tab = "year", q = "", fHouse = "", fYear = "", page = 0, target = 2;
  let selPos = null, selSize = null, dockTimer = 0;
  let pickH = "", q3 = "";   // v1.3.0 กำลังเลือกรูปให้บ้านไหน · คำค้นรูป
  const picked = new Set();

  // ตอนลองดูบัตร: หน้าต่างเมนูหดชิดขวา 8 วินาที ให้เห็นบัตรบนจอ
  const st = document.createElement("style");
  st.textContent = `body.sid-dock .app{position:fixed!important;left:auto!important;right:16px!important;top:50%!important;transform:translateY(-50%)!important;width:430px!important;max-width:40vw!important;height:auto!important;max-height:86vh!important;grid-template-columns:1fr!important}
body.sid-dock .app .side{display:none!important}`;
  document.head.appendChild(st);
  function dock(on) {
    clearTimeout(dockTimer);
    document.body.classList.toggle("sid-dock", !!on);
    if (on) dockTimer = setTimeout(() => { document.body.classList.remove("sid-dock"); act("previewStop", {}); }, 8000);
  }

  function filtered() {
    const s = q.trim().toLowerCase();
    return students().filter((c) => (!fHouse || c.house === fHouse) && (!fYear || String(c.year) === fYear)
      && (!s || `${c.name} ${c.sub || ""}`.toLowerCase().includes(s) || String(c.studentId || "").includes(s)));
  }
  function tabs() {
    const T = [["year", "🎓 จัดชั้นปี"], ["set", "⚙️ ตั้งค่าบัตร"]];
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-sid="tab" data-v="${k}">${l}</button>`).join("")}</div>${SX.links ? SX.links([["school", "📚 กติกาเลื่อนชั้น"]]) : ""}`;
  }

  // v1.5.0 กันมือลั่น: ปุ่มชั้นปีล็อกไว้จนกว่าจะกดปลดล็อก · ล็อกเองหลังแก้เสร็จ ออกจากหน้า หรือครบ 2 นาที
  let lock = true, lockTimer = 0;
  function setLock(on) { clearTimeout(lockTimer); lock = on; if (!on) lockTimer = setTimeout(() => { lock = true; if (SX.S.page === ID) SX.renderAll(); }, 120000); }
  setInterval(() => { if (!lock && SX.S.page !== ID) setLock(true); }, 300);
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#btn-close")) setLock(true); }, true);
  const undoBar = () => { const u = X.undo; return u ? `<div class="pl-lock pl-last"><span>แก้ล่าสุดโดย ${esc(u.by)}: ${esc(u.text)}</span><button class="btn sm" data-sid="undo">↩ ย้อนกลับ</button></div>` : ""; };
  function askYear() {
    const y = target, list = X.list.filter((c) => picked.has(c.key) && Number(c.year) !== y);
    if (!picked.size) return SX.toast("ติ๊กเลือกนักเรียนก่อน", false);
    if (!list.length) return SX.toast(`ทุกคนที่เลือกเป็น ${yearLabel(y)} อยู่แล้ว`, false);
    const odd = (c) => (y < c.year ? "ลดชั้น" : y - c.year > 1 ? `ข้าม ${y - c.year} ชั้น` : "");
    SX.openSheet(`<h4>⚠️ แก้ชั้นปี ${list.length} คน</h4><p>ตรวจชื่อกับปีก่อนยืนยัน</p>
      <div class="pl-chg">${list.map((c) => `<div><b>${esc(c.name)}${SX.sub ? SX.sub(c.sub) : ""}</b><span>${yearLabel(c.year)} → ${yearLabel(y)}</span>${odd(c) ? `<em>${odd(c)}</em>` : "<i></i>"}</div>`).join("")}</div>
      <p>ชุดประจำปีจะเปลี่ยนตาม และคำขอเลื่อนชั้นที่ค้างอยู่จะถูกยกเลิก</p>
      <div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn ${list.some(odd) ? "d" : "p"}" data-ok>ยืนยันแก้ ${list.length} คน</button></div>`, () => {
      act("setYear", { keys: list.map((c) => c.key), year: y }); picked.clear(); setLock(true); SX.renderAll();
    });
  }

  function yearTab() {
    const keys = new Set(students().map((c) => c.key));
    for (const k of [...picked]) if (!keys.has(k)) picked.delete(k);
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    if (page >= pages) page = pages - 1;
    const part = list.slice(page * PAGE, page * PAGE + PAGE);
    const allOn = part.length > 0 && part.every((c) => picked.has(c.key));
    const body = part.map((c) => `<tr class="${picked.has(c.key) ? "sid-ck" : ""}">
      <td><input type="checkbox" data-sid-pick="${esc(c.key)}" ${picked.has(c.key) ? "checked" : ""}></td>
      <td>${esc(c.name)}${SX.sub ? SX.sub(c.sub) : ""}</td><td>${tag(c.house)}</td><td>${yearLabel(c.year)}</td><td>${role(c)}</td>
      <td>${c.online ? `<span class="sid-on">● ออนไลน์</span>` : `<span class="sid-mu">○ ออฟไลน์</span>`}</td></tr>`).join("")
      || `<tr><td colspan="6" class="sid-mu">ไม่พบนักเรียน</td></tr>`;
    const nav = pages > 1 ? `<button class="btn sm" data-sid="page" data-v="-1" ${page ? "" : "disabled"}>◀</button> หน้า ${page + 1} / ${pages} <button class="btn sm" data-sid="page" data-v="1" ${page < pages - 1 ? "" : "disabled"}>▶</button>` : "";
    const counts = {};
    for (const c of students()) counts[c.year] = (counts[c.year] || 0) + 1;
    const opt = (v, cur, label) => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(label)}</option>`;
    const houses = ["", "Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"];
    const years = ["", "1", "2", "3", "4", "5", "6", "7", "8"];
    const yb = [1, 2, 3, 4, 5, 6, 7, 8].map((y) => `<button class="sid-yb ${target === y ? "on" : ""}" data-sid="target" data-v="${y}">${yearLabel(y)}</button>`).join("");
    const cnt = [1, 2, 3, 4, 5, 6, 7, 8].map((y) => `<div>${yearLabel(y)}<b>${counts[y] || 0}</b></div>`).join("");
    const edit = picked.size ? `<div class="sid-card pl-year"><div class="sid-h">ตั้งชั้นปีให้คนที่เลือก (${picked.size} คน)</div>
        <div class="pl-lock${lock ? "" : " open"}"><span>${lock ? "🔒 ล็อกอยู่ แก้ชั้นปีไม่ได้" : "🔓 ปลดล็อกแล้ว · แก้เสร็จหรือครบ 2 นาทีจะล็อกเอง"}</span><button class="btn sm" data-sid="lock">${lock ? "🔓 ปลดล็อก" : "🔒 ล็อก"}</button></div>
        ${lock ? "" : `<div class="sid-years">${yb}</div>
        <div class="sid-acts"><button class="btn p" data-sid="apply">🎓 ตั้งเป็น ${yearLabel(target)} (${picked.size} คน)</button><button class="btn" data-sid="none">ล้างที่เลือก</button></div>
        <div class="sid-mu" style="margin-top:6px">คนที่ออฟไลน์จะเห็นปีใหม่ตอนเข้าเกมครั้งหน้า · บันทึกปีเดิมและปีใหม่ไว้ใน กิจกรรมแอดมิน</div>`}${undoBar()}
        <div class="sid-h" style="margin-top:10px">🪪 ตำแหน่งบนบัตรของคนที่เลือก</div>
        <div class="sid-acts"><button class="btn" data-sid="posMany" data-v="prefect">⭐ ตั้งเป็น Prefect</button><button class="btn" data-sid="posMany" data-v="student">ตั้งเป็น Student</button></div></div>`
      : X.undo ? `<div class="sid-card pl-year">${undoBar()}</div>` : "";
    const nSt = students().length;
    return `<div class="sid-card pl-count"><div class="sid-h">🎓 จำนวนนักเรียนแต่ละปี · รวม ${nSt} คน</div><div class="sid-cnt pl-dash">${cnt}</div></div>
      <div class="sid-card"><div class="sid-h">รายชื่อนักเรียน (ทั้งออนไลน์และออฟไลน์) · ${nSt} คน</div>
        <div class="sid-row"><input id="sid-q" class="in" placeholder="🔍 พิมพ์ชื่อหรือ Student ID เพื่อค้นหา" value="${esc(q)}" autocomplete="off">
          <select id="sid-fh">${houses.map((h) => opt(h, fHouse, h ? `บ้าน: ${h}` : "บ้าน: ทั้งหมด")).join("")}</select>
          <select id="sid-fy">${years.map((y) => opt(y, fYear, y ? `ปี: ${yearLabel(y)}` : "ปี: ทั้งหมด")).join("")}</select></div>
        <table class="sid-t"><thead><tr><th><input type="checkbox" data-sid-all="1" ${allOn ? "checked" : ""} title="เลือกทั้งหน้า"></th><th>ชื่อ</th><th>บ้าน</th><th>ปีตอนนี้</th><th>ตำแหน่ง</th><th>สถานะ</th></tr></thead><tbody>${body}</tbody></table>
        <div class="sid-bar"><span class="sid-mu">พบ ${list.length} คน · เลือกไว้ ${picked.size} คน</span><span>${nav}</span></div></div>
      ${edit}`;
  }

  // v1.3.0 รูปบัตรในกระเป๋า 4 บ้าน (เลือกจากคลังรูปกระเป๋า แบบเดียวกับตั้งรูปของในร้านค้า)
  function bagImgs() {
    const B = X.bag || {};
    if (!B.ok) return `<div class="sid-card"><div class="sid-h">🖼️ รูปบัตรในกระเป๋า</div><div class="sid-mu">ไม่พบ Portkey_Bag</div></div>`;
    const url = (p) => (!p || /^(https?:|data:|fw:|\/)/.test(p) ? p : (B.base || "/Portkey_Bag/ui/") + p);
    const boxes = (B.houses || []).map((x) => `<div class="sid-hb ${pickH === x.house ? "on" : ""}">
        <img src="${esc(x.url)}" alt="">
        <div>${tag(x.house)}</div><div class="sid-mu">${x.custom ? "ตั้งเอง" : "รูปเริ่มต้น"}</div>
        <button class="btn sm" data-sid="pickH" data-v="${esc(x.house)}">${pickH === x.house ? "ปิด" : "🖼️ เลือกรูป"}</button></div>`).join("");
    let picker = "";
    const cur = (B.houses || []).find((x) => x.house === pickH);
    if (cur) {
      const s = q3.trim().toLowerCase();
      const all = (B.lib || []).filter((x) => !s || `${x.name} ${x.path}`.toLowerCase().includes(s));
      const part = all.slice(0, 120);
      const grid = part.map((x) => `<button class="sid-im ${x.path === cur.path ? "on" : ""}" data-sid="setImg" data-v="${esc(x.path)}" title="${esc(x.name || x.path)}"><img src="${esc(url(x.path))}" alt="" loading="lazy"><span>${esc(x.name || x.path.split("/").pop())}</span></button>`).join("")
        || `<div class="sid-mu">ไม่พบรูป</div>`;
      picker = `<div class="sid-pick"><div class="sid-row"><b>เลือกรูปบัตร ${esc(cur.house)}</b>
          <input id="sid-q3" class="in" placeholder="🔍 ค้นหารูปในคลัง" value="${esc(q3)}" autocomplete="off">
          <button class="btn sm" data-sid="setImg" data-v="">↩️ ใช้รูปเริ่มต้น</button></div>
        <div class="sid-ims">${grid}</div>
        <div class="sid-mu">${all.length > part.length ? `แสดง ${part.length} จาก ${all.length} รูป พิมพ์ค้นหาเพื่อหารูปอื่น · ` : ""}เพิ่มรูปใหม่เข้าคลังได้ที่ ADMIN › 🎒 กระเป๋า › คลังรูป (แบบเดียวกับรูปของในร้านค้า)</div></div>`;
    }
    return `<div class="sid-card"><div class="sid-h">🖼️ รูปบัตรในกระเป๋า (ผู้เล่นเห็นรูปตามบ้านของตัวเอง)</div>
      ${B.virtual ? "" : `<div class="sid-mu" style="color:var(--te3b93c, #e3b93c)">กระเป๋าเวอร์ชันนี้ยังไม่รองรับรูปตามบ้าน (ต้องใช้ Portkey_Bag 2.7.0 ขึ้นไป)</div>`}
      <div class="sid-hs">${boxes}</div>${picker}
      <div class="sid-mu" style="margin-top:6px">เปลี่ยนรูปแล้วผู้เล่นเห็นทันทีตอนเปิดกระเป๋าครั้งถัดไป</div></div>`;
  }

  function setTab() {
    const s = X.settings;
    if (selPos === null) selPos = s.pos || "tr";
    if (selSize === null) selSize = s.size || 34;
    const mn = X.sizeMin || 15, mx = X.sizeMax || 70;
    const grid = POS.map(([id, label]) => `<button class="sid-pos ${selPos === id ? "on" : ""}" data-sid="pos" data-v="${id}">${esc(label)}</button>`).join("");
    return `<div class="sid-card"><div class="sid-h">⚙️ ตั้งค่าบัตรนักเรียน</div>
      <div class="sid-lb">📍 ตำแหน่งบัตรบนจอ (ตอนกด "ใช้" ทั้งเจ้าของและคนที่เห็น)</div>
      <div class="sid-grid">${grid}</div>
      <div class="sid-lb">📏 ขนาดบัตร: <b id="sid-size-v">${selSize}</b>% ของความกว้างจอ</div>
      <div class="sid-size"><input type="range" id="sid-size" min="${mn}" max="${mx}" step="1" value="${selSize}"></div>
      <div class="sid-acts" style="margin:6px 0 12px"><button class="btn" data-sid="preview">👁 ลองดูบนจอ</button><span class="sid-mu">เมนูหดไปทางขวา เห็นบัตรตัวอย่าง 8 วินาที (ยังไม่บันทึก)</span></div>
      <div class="sid-lb">ระยะที่คนอื่นเห็นบัตรตอนกด "ใช้" (เมตร)</div>
      <input id="sid-range" class="in" type="number" min="0.5" max="10" step="0.5" value="${s.range / 100}" style="width:120px">
      <div class="sid-lb"><label><input type="checkbox" id="sid-auto" ${s.autoGive ? "checked" : ""}> แจกบัตรเข้ากระเป๋าอัตโนมัติตอนถูกคัดสรรบ้าน</label></div>
      <div class="sid-acts" style="margin-top:10px"><button class="btn p" data-sid="save">💾 บันทึก</button><button class="btn" data-sid="giveAll">🪪 แจกบัตรให้คนที่ยังไม่มี</button></div>
      <div class="sid-mu" style="margin-top:8px">บัตรให้คนอื่นและทิ้งไม่ได้ · วันเกิด / เชื้อชาติ มาจากหน้าสร้างตัวละคร (แก้ที่นั่น) · ตำแหน่ง Student / Prefect ตั้งที่หน้าผู้เล่น (ปุ่ม 🎓 ข้อมูลนักเรียน) หรือติ๊กหลายคนในแท็บ จัดชั้นปี · อาจารย์มาจาก ตั้งค่าสมุด › อาจารย์ประจำวิชา · ผู้เล่นพิมพ์ /checkid ในแชทเพื่อตรวจบัตรของตัวเอง</div></div>${bagImgs()}`;
  }

  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="sid">${tabs()}${tab === "set" ? setTab() : yearTab()}</div>`;
  }
  function caretEnd(elId, pos) { const el = document.getElementById(elId); if (el) { try { const n = pos == null ? el.value.length : Math.min(pos, el.value.length); el.focus(); el.setSelectionRange(n, n); } catch { /* ไม่เป็นไร */ } } }

  function click(e) {
    const el = e.target.closest("[data-sid]");
    if (!el || el.disabled) return false;
    const d = el.dataset, a = d.sid;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "page") { page = Math.max(0, page + Number(d.v)); SX.renderAll(); return true; }
    if (a === "target") { target = Number(d.v); SX.renderAll(); return true; }
    if (a === "none") { picked.clear(); SX.renderAll(); return true; }
    if (a === "lock") { setLock(!lock); SX.renderAll(); return true; }
    if (a === "undo") { if (X.undo) SX.askText("ย้อนกลับชั้นปี", `คืนชั้นปีเดิม: ${X.undo.text} ?`, null, () => act("undoYear", {}), { ok: "ย้อนกลับ" }); return true; }
    if (a === "apply") { if (!lock) askYear(); return true; }
    if (a === "posMany") { if (!picked.size) { SX.toast("ติ๊กเลือกนักเรียนก่อน", false); return true; } SX.askText("ตำแหน่งบนบัตร", `ตั้ง ${picked.size} คนที่เลือกเป็น ${ROLE[d.v]}?`, null, () => act("setPos", { keys: [...picked], pos: d.v }), { ok: `ตั้งเป็น ${ROLE[d.v]}` }); return true; }
    if (a === "giveAll") { SX.askText("แจกบัตร", "แจกบัตรให้ทุกคนที่ออนไลน์ มีบ้าน แต่ยังไม่เคยได้บัตร?", null, () => act("giveAll", {}), { ok: "แจกบัตร" }); return true; }
    if (a === "pickH") { pickH = pickH === d.v ? "" : d.v; q3 = ""; SX.renderAll(); return true; }
    if (a === "setImg") { if (pickH) act("setBagImage", { house: pickH, path: d.v }); return true; }
    if (a === "pos") { selPos = d.v; SX.renderAll(); return true; }
    if (a === "preview") { dock(true); act("preview", { pos: selPos, size: selSize }); return true; }
    if (a === "save") {
      const m = Number((document.getElementById("sid-range") || {}).value);
      act("settings", { range: Math.round((Number.isFinite(m) && m > 0 ? m : 1) * 100), autoGive: !!(document.getElementById("sid-auto") || {}).checked, pos: selPos, size: selSize });
      return true;
    }
    return false;
  }
  function change(e) {
    const t = e.target;
    if (!t || !X) return false;
    if (t.dataset && t.dataset.sidPick) { if (t.checked) picked.add(t.dataset.sidPick); else picked.delete(t.dataset.sidPick); SX.renderAll(); return true; }
    if (t.dataset && t.dataset.sidAll) {
      const r = filtered().slice(page * PAGE, page * PAGE + PAGE);
      for (const c of r) { if (t.checked) picked.add(c.key); else picked.delete(c.key); }
      SX.renderAll(); return true;
    }
    if (t.id === "sid-fh") { fHouse = t.value; page = 0; SX.renderAll(); return true; }
    if (t.id === "sid-fy") { fYear = t.value; page = 0; SX.renderAll(); return true; }
    return false;
  }
  function input(e) {
    const t = e.target;
    if (!t) return false;
    if (t.id === "sid-size") { selSize = Math.round(Number(t.value) || 34); const v = document.getElementById("sid-size-v"); if (v) v.textContent = selSize; return true; }
    if (t.id === "sid-q") { q = t.value; page = 0; const cp = e.target.selectionStart; SX.renderAll(); caretEnd("sid-q", cp); return true; }
    if (t.id === "sid-q3") { q3 = t.value; const cp = e.target.selectionStart; SX.renderAll(); caretEnd("sid-q3", cp); return true; }
    return false;
  }
  // v1.12.0 หน้าต่าง 🎓 ข้อมูลนักเรียน ในหน้าผู้เล่น (sixski-admin 1.35.0+ วาดกรอบและส่งปุ่มให้)
  let wY = 0, wFor = "";
  const who = {
    title: "🎓 ข้อมูลนักเรียน",
    render(w) {
      if (!w.key) return `<div class="empty">คนนี้ยังไม่มีข้อมูลนักเรียน</div>`;
      const own = `${w.key}|${w.year}`; if (wFor !== own) { wFor = own; wY = 0; }
      const info = `<div class="adm-wh-i">Student ID <b>${esc(w.studentId || "-")}</b> · วันเกิด <b>${esc(w.dob || "Unknown")}</b> · สัญชาติ <b>${esc(w.nationality || "Unknown")}</b><br>บัตรนักเรียน <b>${w.given ? "ได้แล้ว" : w.house ? "ยังไม่ได้ (เข้าเกมแล้วจะได้เอง)" : "ได้ตอนคัดสรรบ้าน"}</b></div>`;
      const photo = `<div class="adm-wh-h"><span>รูปบนบัตร: ${w.photo ? "มีรูปแล้ว" : "ยังไม่ใส่รูป"}</span>${w.photo ? `<button class="s dg" data-wh="photo" data-ask="กดอีกครั้งเพื่อลบรูป">ลบรูป</button>` : ""}</div>`;
      if (w.role === "professor") return `${info}<div class="adm-wh-i">🎓 <b>Professor</b> ${esc(w.subject || "")} · แก้ที่ ตั้งค่าสมุด › อาจารย์ประจำวิชา</div>${photo}`;
      const diff = wY - w.year, warn = !wY ? "" : diff < 0 ? "ลดชั้น" : diff > 1 ? `ข้าม ${diff} ชั้น` : "เลื่อนชั้น";
      return `${info}<div class="adm-wh-h">ชั้นปี</div><div class="adm-wh-a">${[1, 2, 3, 4, 5, 6, 7, 8].map((y) => `<button class="${(wY || w.year) === y ? "on" : ""}" data-wh="year|${y}">${y > 7 ? "จบแล้ว" : `ปี ${y}`}</button>`).join("")}</div>
        ${wY ? `<div class="adm-wh-f" style="border:0;padding:0;margin-top:8px"><span><b>${yearLabel(w.year)} ➡ ${yearLabel(wY)}</b> (${warn})<small>ชุดประจำปีเปลี่ยนตาม คำขอเลื่อนชั้นที่ค้างอยู่ถูกยกเลิก</small></span><button class="g" data-wh="save">เปลี่ยนชั้นปี</button></div>` : ""}
        <div class="adm-wh-h">ตำแหน่งบนบัตร</div><div class="adm-wh-a"><button class="${w.role === "prefect" ? "" : "on"}" data-wh="pos|student">Student</button><button class="${w.role === "prefect" ? "on" : ""}" data-wh="pos|prefect">⭐ Prefect</button></div>${photo}`;
    },
    act(k, v, w) {
      if (k === "year") { wY = Number(v[0]) === w.year ? 0 : Number(v[0]); return true; }
      if (k === "save") act("setYear", { keys: [w.key], year: wY });
      else if (k === "pos") { if (v[0] === w.role) return false; act("setPos", { keys: [w.key], pos: v[0] }); } else if (k === "photo") act("clearPhoto", { key: w.key });
      return undefined;
    },
  };
  SX.registerPage(ID, { who, render, click, change, input, data(d) { X = d; return true; } });
})();
