// =====================================================================
// Portkey_Emote: ส่วนขยายเมนู F6 (โหลดเข้าไปในหน้าเมนูของ Portkey_Admin)  v1.2.1
// แท็บ 💃 ท่าทาง : 📋 ท่าในเมนู (แก้ชื่อ / หมวด / ลำดับ / ลบ) · 🔍 เพิ่มจากไฟล์เกม
// ⚙️ ตั้งค่า > 💃 ท่าทาง : ปุ่มเปิดเมนู / หยุดท่า / ปรับตำแหน่ง และระยะขยับสูงสุด
// ทุกคำสั่งส่งเป็น "emote.xxx" ให้เซิร์ฟเวอร์ Portkey_Emote ตรวจสิทธิ์อีกครั้ง
// =====================================================================
(() => {
  const A = window.PKAdmin;
  const esc = A.esc, $ = A.$, val = A.val, P = A.P;
  const E = () => (A.S && A.S.ext && A.S.ext.emote) || null;
  const act = (type, data) => A.act(`emote.${type}`, data);
  const TAB = "emote";
  const fileName = (p) => String(p || "").slice(String(p || "").lastIndexOf("/") + 1).split(".")[0];

  // ---------------- สถานะของหน้า ----------------
  const st = {
    cat: "emote", q: "", editing: "",                         // 📋 ท่าในเมนู
    gq: "", res: null,                                        // 🔍 เพิ่มจากไฟล์เกม
    pending: false, adding: "",
  };
  let searchTimer = 0;

  const catOptions = (cur) => (E() ? E().cats : []).map((c) => `<option value="${esc(c.id)}" ${c.id === cur ? "selected" : ""}>${esc(c.icon)} ${esc(c.label)}</option>`).join("");

  // ---------------- 📋 ท่าในเมนู ----------------
  function listPage() {
    const e = E();
    const chips = e.cats.map((c) => {
      const n = e.list.filter((x) => x.cat === c.id).length;
      return `<button class="em-pill ${c.id === st.cat ? "on" : ""}" data-em-cat="${esc(c.id)}">${esc(c.icon)} ${esc(c.label)} (${n})</button>`;
    }).join("");
    return `<div class="box"><h3>ท่าที่ผู้เล่นเห็นในเมนู ${esc(keyOf("menu"))}</h3>
        <div class="em-chips">${chips}</div>
        <input id="em-q" placeholder="🔍 ค้นชื่อในหมวดนี้" value="${esc(st.q)}" autocomplete="off">
        <div class="em-list" id="em-list">${listRows()}</div>
        <div class="muted">ลำดับในเมนูผู้เล่นเรียงตามรายการนี้ · อยากได้ท่าเพิ่ม ไปที่ 🔍 เพิ่มจากไฟล์เกม</div></div>`;
  }
  function listRows() {
    const e = E();
    const all = e.list.filter((x) => x.cat === st.cat);
    const q = st.q.trim().toLowerCase();
    const rows = q ? all.filter((x) => `${x.name} ${x.path}`.toLowerCase().includes(q)) : all;
    if (!rows.length) return `<div class="muted">ไม่มีท่าในหมวดนี้</div>`;
    return rows.map((x) => {
      const i = all.indexOf(x);
      if (st.editing === x.id) {
        return `<div class="em-row edit"><input id="em-e-name" value="${esc(x.name)}" maxlength="40" style="flex:1;min-width:160px">
          <select id="em-e-cat">${catOptions(x.cat)}</select>
          <button class="btn" data-em-save="${esc(x.id)}">บันทึก</button><button class="btn alt" data-em-edit="">ยกเลิก</button></div>`;
      }
      return `<div class="em-row"><span class="no">${i + 1}.</span>
        <span class="nm"><b>${esc(x.name)}${Array.isArray(x.hold) && x.hold.length ? " 🍴" : ""}</b><span class="fn">${esc(fileName(x.path))}</span></span>
        <button class="btn blue em-mini" data-em-try="${esc(x.path)}" data-name="${esc(x.name)}">▶ ลอง</button>
        <button class="btn alt em-mini" data-em-move="${esc(x.id)}" data-dir="up" ${i === 0 ? "disabled" : ""} title="เลื่อนขึ้น">▲</button>
        <button class="btn alt em-mini" data-em-move="${esc(x.id)}" data-dir="down" ${i === all.length - 1 ? "disabled" : ""} title="เลื่อนลง">▼</button>
        <button class="btn alt em-mini" data-em-edit="${esc(x.id)}" title="แก้ชื่อ / หมวด">✏️</button>
        <button class="btn bad em-mini" data-em-del="${esc(x.id)}" data-name="${esc(x.name)}" title="ลบ">×</button></div>`;
    }).join("");
  }
  const updateList = () => { const el = $("em-list"); if (el) el.innerHTML = listRows(); };

  // ---------------- 🔍 เพิ่มจากไฟล์เกม ----------------
  function gamePage() {
    const e = E();
    return `<div class="box"><h3>ค้นจากไฟล์เกม แล้วเพิ่มเข้าเมนู</h3>
        <div class="muted">ท่าทั้งหมดในไฟล์เกม ${e.gameTotals.anims.toLocaleString()} ท่า</div>
        <input id="em-gq" placeholder="🔍 ค้นเป็นภาษาอังกฤษ เช่น sit, dance, wave, drink, sleep" value="${esc(st.gq)}" autocomplete="off">
        <div class="muted">กด ▶ ลอง เพื่อดูท่าบนตัวคุณก่อน ถ้าชอบกด ➕ เพิ่ม แล้วตั้งชื่อภาษาไทย · ท่าที่ขึ้นต้นด้วย HU / Hu / STU / AD มักใช้กับตัวละครผู้เล่นได้</div>
        <div class="em-list" id="em-glist">${gameRows()}</div></div>`;
  }
  function gameRows() {
    const r = st.res;
    if (!r) return `<div class="muted">${st.pending ? "กำลังค้นหา..." : "พิมพ์คำค้นด้านบน"}</div>`;
    if (!r.rows.length) return `<div class="muted">ไม่พบ</div>`;
    const rows = r.rows.map((x, i) => {
      const adding = st.adding === x.path;
      return `<div class="em-row"><span class="no">${r.offset + i + 1}.</span>
          <span class="nm"><b>${esc(x.name)}</b><span class="fn">หมวดในไฟล์เกม: ${esc(x.cat)}</span></span>
          <button class="btn blue em-mini" data-em-try="${esc(x.path)}" data-name="${esc(x.name)}">▶ ลอง</button>
          ${x.added ? `<span class="added">✓ อยู่ในเมนูแล้ว</span>` : `<button class="btn em-mini" data-em-add="${adding ? "" : esc(x.path)}">${adding ? "ยกเลิก" : "➕ เพิ่ม"}</button>`}</div>
        ${adding ? `<div class="em-row edit"><input id="em-a-name" placeholder="ตั้งชื่อภาษาไทยสั้นๆ" maxlength="40" style="flex:1;min-width:160px">
          <select id="em-a-cat">${catOptions(guessCat(x.cat))}</select>
          <button class="btn" data-em-addok="${esc(x.path)}">บันทึกเข้าเมนู</button></div>` : ""}`;
    }).join("");
    const pager = r.total > 60 ? `<div class="row" style="justify-content:center">${r.offset > 0 ? `<button class="btn alt" data-em-page="-60">← ก่อนหน้า</button>` : ""}
      <span class="muted">${r.offset + 1}-${Math.min(r.total, r.offset + 60)} จาก ${r.total.toLocaleString()}</span>
      ${r.offset + 60 < r.total ? `<button class="btn alt" data-em-page="60">ถัดไป →</button>` : ""}</div>` : `<div class="muted">เจอ ${r.total} รายการ</div>`;
    return rows + pager;
  }
  // หมวดในไฟล์เกม (ภาษาไทย) -> หมวดของเมนู
  function guessCat(gameCat) {
    const m = { "อารมณ์": "emote", "ยืน": "stand", "นั่ง": "sit", "กิน": "eat", "ดื่ม": "drink", "ทำงาน": "work", "นอน": "sleep" };
    return m[gameCat] || "other";
  }
  function search(offset = 0) {
    st.pending = true;
    act("search", { q: st.gq, offset });
  }
  const updateGame = () => { const el = $("em-glist"); if (el) el.innerHTML = gameRows(); };

  // ---------------- ⚙️ ตั้งค่า ----------------
  const keyOf = (k) => A.keyLabel((E() && E().settings.keys[k]) || "");
  function settingsPage() {
    const s = E().settings;
    const f = (id, label, v, type = "text") => `<div class="col"><label>${label}</label><input id="em-set-${id}" type="${type}" value="${esc(v)}" ${type === "number" ? `min="0.5" max="5" step="0.5"` : ""}></div>`;
    return `<div class="box"><h3>ตั้งค่าเมนูท่าทาง</h3>
      <div class="perms">${f("menu", "ปุ่มเปิด / ปิดเมนูท่าทาง", s.keys.menu)}${f("stop", "ปุ่มหยุดท่า", s.keys.stop)}
        ${f("place", "ปุ่มโหมดปรับตำแหน่ง / ยืนยัน", s.keys.place)}${f("placeMaxM", "ขยับตัวได้ไกลสุดจากจุดเดิม (เมตร)", s.placeMaxM, "number")}</div>
      <div class="muted">ชื่อปุ่ม: a-z, 0-9, f1-f12, num0-num9, home, end, insert, delete, pageup, pagedown</div>
      <div class="em-warn">⚠️ F1-F4 ในเกมใช้สลับชุดคาถาด้วย ถ้าตั้งเป็น F3 กดเปิดเมนูแล้วชุดคาถาจะสลับเป็นชุดที่ 3 ด้วย
        ถ้าไม่อยากให้สลับ เปลี่ยนเป็นปุ่มอื่น เช่น f7 หรือ f8 · Enter และ T ใช้เปิดแชต อย่าใช้</div>
      <button class="btn" data-em-setsave="1">บันทึก</button></div>`;
  }

  // ---------------- ปุ่มต่าง ๆ ----------------
  async function onClick(e, b, d) {
    if (!E()) return false;
    if (d.emCat) { st.cat = d.emCat; st.editing = ""; A.render(); return true; }
    if (d.emEdit !== undefined) { st.editing = d.emEdit; updateList(); const n = $("em-e-name"); if (n) n.focus(); return true; }
    if (d.emSave) {
      act("edit", { id: d.emSave, name: val("em-e-name"), cat: val("em-e-cat") });
      st.editing = "";
      return true;
    }
    if (d.emMove) { act("move", { id: d.emMove, dir: d.dir }); return true; }
    if (d.emDel) {
      if (!(await A.confirm(`ลบ "${d.name}" ออกจากเมนูท่าทาง? (ผู้เล่นที่ตั้งเป็นท่าโปรดไว้จะหายไปด้วย)`))) return true;
      act("remove", { id: d.emDel });
      return true;
    }
    if (d.emTry) {
      const seconds = 10;
      act("preview", { clip: d.emTry, seconds });
      if (typeof A.miniPlay === "function") A.miniPlay({ label: d.name || fileName(d.emTry), seconds, onStop: () => act("previewStop", {}) });
      return true;
    }
    if (d.emPage) { const r = st.res; if (r) search(Math.max(0, r.offset + Number(d.emPage))); return true; }
    if (d.emAdd !== undefined) { st.adding = d.emAdd; updateGame(); const n = $("em-a-name"); if (n) n.focus(); return true; }
    if (d.emAddok) {
      const name = val("em-a-name").trim();
      if (!name) { A.toast("ตั้งชื่อก่อนบันทึก", false); return true; }
      act("add", { path: d.emAddok, name, cat: val("em-a-cat") });
      st.adding = "";
      const r = st.res;
      if (r) { const row = r.rows.find((x) => x.path === d.emAddok); if (row) row.added = true; }
      return true;
    }
    if (d.emSetsave) {
      act("settingsSave", { keys: { menu: val("em-set-menu"), stop: val("em-set-stop"), place: val("em-set-place") }, placeMaxM: Number(val("em-set-placeMaxM")) });
      return true;
    }
    return false;
  }
  function onInput(e) {
    const el = e.target;
    if (el.id === "em-q") { st.q = el.value; updateList(); return; }
    if (el.id === "em-gq") { st.gq = el.value; clearTimeout(searchTimer); searchTimer = setTimeout(() => search(0), 350); }
  }
  function onEvent(name, data) {
    if (name !== "emote.search" || !data) return;
    st.res = data;
    st.pending = false;
    updateGame();
  }
  function onData() {
    if (!E()) return;
    if (st.editing && !E().list.some((x) => x.id === st.editing)) st.editing = "";
  }

  // ---------------- ลงทะเบียนกับเมนู F6 ----------------
  const has = () => !!E() && P("emotes");
  A.registerExt({
    id: "emote",
    tabs: [
      { id: TAB, label: "💃 Emote", show: has, subs: [
        { id: "list", label: "📋 ท่าในเมนู", show: has, render: listPage },
        { id: "game", label: "🔍 เพิ่มจากไฟล์เกม", show: has, render: gamePage },
      ] },
    ],
    subs: { settings: [{ id: "emote", label: "💃 Emote", show: has, render: settingsPage }] },
    logTypes: ["emote"],
    onClick, onInput, onEvent, onData,
    afterRender(tab, sub) {
      if (tab === TAB && sub === "game" && !st.res && !st.pending) search();
    },
  });
})();
