// =====================================================================
// Portkey_Board v1.0.0: หน้า "บอร์ดประกาศ" ในเมนู Home (sixski-admin)
//   📍 จุดบอร์ด (วาง เลื่อน ? ตั้งระยะ) · 📌 ประกาศ (ปัก ลบ เห็นชื่อคนแปะ) · 📜 ประวัติ
// แสดงผลและส่งปุ่มอย่างเดียว สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "board", SX = window.SX; if (!SX) return;
  const { esc } = SX, $ = (id) => document.getElementById(id);
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "pts", scope = "", pick = "common", cm = 10;
  const name = (s) => (X.scopes.find(([k]) => k === s) || ["", s])[1];
  const opts = (cur, all) => (all ? `<option value="">ทุกบอร์ด</option>` : "") + X.scopes.map(([k, n]) => `<option value="${esc(k)}" ${k === cur ? "selected" : ""}>${esc(n)}</option>`).join("");
  const at = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, "0"); return `${d.getDate()}/${d.getMonth() + 1} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const left = (t) => { const h = (t - Date.now()) / 36e5; return h >= 24 ? `${Math.floor(h / 24)} วัน` : h >= 1 ? `${Math.floor(h)} ชม.` : "ใกล้หมด"; };
  const editing = () => X && X.boards.find((b) => b.id === X.edit);

  const range = (b, w, label) => `<div class="bd-row"><span class="bd-lb">${label}</span><input class="in" type="number" min="${w === "see" ? 1 : 0.5}" max="30" step="0.5" data-keep="no" id="bd-${w}-${esc(b.id)}" value="${b[w]}" style="width:74px"> เมตร
    <button class="btn sm" data-bd="range" data-w="${w}" data-id="${esc(b.id)}">ตั้ง</button><button class="btn sm" data-bd="rangeHere" data-w="${w}" data-id="${esc(b.id)}">📏 ใช้ระยะที่ยืนอยู่</button></div>`;
  const pad = (b) => `<div class="bd-pad">${[["", ""], ["u", "▲"], ["f", "เข้าใน"], ["l", "◀"], ["", ""], ["r", "▶"], ["", ""], ["d", "▼"], ["b", "ออกมา"]]
    .map(([k, l]) => (k ? `<button class="btn sm" data-bd="nudge" data-dir="${k}" data-id="${esc(b.id)}">${l}</button>` : "<span></span>")).join("")}</div>
    <div class="bd-row" style="justify-content:center"><span class="bd-mu">เลื่อนทีละ</span>${[5, 10, 30].map((n) => `<button class="btn sm ${n === cm ? "p" : ""}" data-bd="cm" data-v="${n}">${n} ซม.</button>`).join("")}</div>`;
  const editCard = (b) => `<div class="bd-card"><div class="bd-h">เลื่อน ? ให้อยู่กลางบอร์ด · ${esc(name(b.scope))}</div>
      <div class="bd-mu">ซ้ายขวานับตอนหันหน้าเข้าบอร์ด · ตอนนี้มีแค่คุณที่เห็น ? ค้างไว้</div>${pad(b)}
      <div class="bd-row" style="justify-content:flex-end"><button class="btn sm" data-bd="here" data-id="${esc(b.id)}">📍 ย้ายมาตรงที่ฉันยืน</button><button class="btn p" data-bd="done">💾 บันทึก</button></div></div>`;
  function ptsTab() {
    const cards = X.boards.map((b) => `<div class="bd-card"><div class="bd-row"><select data-bd-scope="${esc(b.id)}">${opts(b.scope)}</select>
        <span class="bd-tag">${b.away === null ? "อยู่คนละที่กับคุณ" : `ห่างจากคุณ ${b.away} ม.`}</span></div>
      ${range(b, "see", "เห็น ? ใน")}${range(b, "use", "กดปุ่มได้ใน")}
      <div class="bd-row" style="justify-content:flex-end"><button class="btn sm d" data-bd="del" data-id="${esc(b.id)}" data-name="${esc(name(b.scope))}">🗑 ลบ</button><button class="btn sm" data-bd="goto" data-id="${esc(b.id)}">🏃 วาร์ปไป</button><button class="btn sm" data-bd="edit" data-id="${esc(b.id)}">✥ เลื่อน ?</button></div></div>`).join("");
    return `<div class="bd-card"><div class="bd-h">วางบอร์ดใหม่</div>
        <div class="bd-mu">ยืนชิดหน้าบอร์ด ตรงกลาง หันหน้าเข้าบอร์ด แล้วกดตั้ง · บอร์ดเดียวกันวางได้หลายจุด เห็นประกาศชุดเดียวกัน</div>
        <div class="bd-row"><select id="bd-pick">${opts(pick)}</select><button class="btn p" data-bd="add">📍 ตั้งตรงนี้</button></div></div>
      ${cards || `<div class="empty">ยังไม่มีจุดบอร์ด</div>`}`;
  }
  const filter = () => `<div class="bd-row"><select id="bd-filter">${opts(scope, true)}</select></div>`;
  function noteTab() {
    const rows = X.notes.filter((n) => !scope || n.scope === scope).map((n) => `<tr><td>${n.pin ? "📌 " : ""}<b>${esc(n.title || (n.img && !n.text ? "(รูป)" : "ไม่มีหัวข้อ"))}</b>${n.img ? " 🖼" : ""}<div class="bd-mu">${esc(n.text)}</div></td>
      <td>${esc(name(n.scope))}<div class="bd-mu">โดย ${esc(n.name)}</div></td><td>${at(n.at)}<div class="bd-mu">เหลือ ${left(n.exp)}</div></td>
      <td><button class="btn sm" data-bd="notePin" data-id="${esc(n.id)}" data-on="${n.pin ? "" : "1"}">${n.pin ? "เลิกปัก" : "ปัก"}</button> <button class="btn sm d" data-bd="noteDel" data-id="${esc(n.id)}" data-name="${esc(n.title || "แผ่นนี้")}">ลบ</button></td></tr>`).join("");
    return `<div class="bd-card">${filter()}${rows ? `<table class="bd-t"><tr><th>ประกาศ</th><th>บอร์ด</th><th>แปะเมื่อ</th><th></th></tr>${rows}</table>` : `<div class="bd-mu">ไม่มีประกาศ</div>`}
      <div class="bd-mu">ชื่อคนแปะเห็นเฉพาะในหน้านี้ ผู้เล่นไม่เห็น · ปักได้บอร์ดละ ${X.maxPins} แผ่น</div></div>`;
  }
  const DID = { post: "แปะ", edit: "แก้", del: "ลบของตัวเอง", adminDel: "แอดมินลบ", pin: "ปัก", unpin: "เลิกปัก", expire: "หมดเวลา" };
  function logTab() {
    const rows = X.log.filter((l) => !scope || l.scope === scope).map((l) => `<tr><td>${at(l.t)}</td><td>${esc(DID[l.act] || l.act)}<div class="bd-mu">${esc(l.by || "ระบบ")}</div></td>
      <td><b>${esc(l.title || (l.img && !l.text ? "(รูป)" : "ไม่มีหัวข้อ"))}</b>${l.img ? " 🖼" : ""}<div class="bd-mu">${esc(l.text)}</div></td><td>${esc(name(l.scope))}<div class="bd-mu">ของ ${esc(l.owner)}</div></td></tr>`).join("");
    return `<div class="bd-card">${filter()}${rows ? `<table class="bd-t"><tr><th>เวลา</th><th>ทำอะไร</th><th>ประกาศ</th><th>บอร์ด</th></tr>${rows}</table>` : `<div class="bd-mu">ยังไม่มีประวัติ</div>`}</div>`;
  }
  function render() {
    const b = editing();
    document.body.classList.toggle("bd-dock", !!b);
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (b) return editCard(b);
    return `<div class="tabs">${[["pts", "📍 จุดบอร์ด"], ["notes", `📌 ประกาศ (${X.notes.length})`], ["log", "📜 ประวัติ"]].map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-bd="tab" data-v="${k}">${l}</button>`).join("")}</div>${tab === "notes" ? noteTab() : tab === "log" ? logTab() : ptsTab()}`;
  }
  function click(e) {
    const el = e.target.closest("[data-bd]"); if (!el) return false;
    const d = el.dataset, a = d.bd;
    if (a === "tab") { tab = d.v; SX.renderAll(); }
    else if (a === "cm") { cm = Number(d.v); SX.renderAll(); }
    else if (a === "add") act("add", { scope: $("bd-pick").value });
    else if (a === "range") act("range", { id: d.id, which: d.w, m: Number($(`bd-${d.w}-${d.id}`).value) });
    else if (a === "rangeHere") act("range", { id: d.id, which: d.w, here: true });
    else if (a === "nudge") act("nudge", { id: d.id, dir: d.dir, cm });
    else if (a === "notePin") act("notePin", { id: d.id, on: !!d.on });
    else if (a === "del") SX.askText("ลบจุดบอร์ด", `ลบจุดของบอร์ด ${d.name}? (ประกาศบนบอร์ดยังอยู่)`, null, () => act("del", { id: d.id }), { ok: "ลบ", danger: true });
    else if (a === "noteDel") SX.askText("ลบประกาศ", `ลบ "${d.name}"? เอาคืนไม่ได้`, null, () => act("noteDel", { id: d.id }), { ok: "ลบ", danger: true });
    else act(a, { id: d.id });
    return true;
  }
  function change(e) {
    const t = e.target;
    if (t.id === "bd-filter") { scope = t.value; SX.renderAll(); return true; }
    if (t.id === "bd-pick") { pick = t.value; return true; }
    if (t.dataset && t.dataset.bdScope) { act("scope", { id: t.dataset.bdScope, scope: t.value }); return true; }
    return false;
  }
  // ไปหน้าอื่นทั้งที่ยังเลื่อน ? อยู่ = เมนูกลับขนาดเดิม
  setInterval(() => { if (SX.S.page !== ID) document.body.classList.remove("bd-dock"); }, 300);
  SX.registerPage(ID, { render, click, change, data(d) { X = d; return true; } });
})();
