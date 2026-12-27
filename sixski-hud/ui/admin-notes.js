// =====================================================================
// sixski-hud: หน้า "แจ้งเตือน" ในเมนูแอดมิน (เลือกแบบ สี ไอคอน ข้อความ เวลา ของแจ้งเตือนทุกระบบ)
// =====================================================================
(() => {
  const ID = "notes", SX = window.SX; if (!SX) return;
  const RB = { good: "#35684a", bad: "#8e2f2f", warn: "#b0651f", gold: "#b98f4e" }, PC = { brown: "#4a2c14", red: "#a3170f", blue: "#1d5c96", green: "#1f6b2e" };
  const CN = { good: "เขียว", bad: "แดง", warn: "ส้ม", gold: "ทอง", brown: "น้ำตาล", red: "แดง", blue: "น้ำเงิน", green: "เขียว" };
  const SN = ["ป้ายริบบิ้นซ้าย", "กระดาษล่างจอ", "แถบกลางจอ"];
  // คำตัวอย่างตอนกด "ลองดูในเกม"
  const EX = { "ของ": "มะเขือเทศ", "จำนวน": "3", "คน": "Draco", "เงิน": "84 ซิกเกิ้ล", "สกุลเงิน": "ซิกเกิ้ล", "สัตว์": "นิฟเฟลอร์", "คำใบ้": "มองหาต้นไม้ที่ไม่มีเงา", "ระยะ": "ใกล้แล้ว", "เลเวล": "6", "บอส": "โทรลล์ภูเขา", "ดันเจียน": "ถ้ำใต้ปราสาท", "สนาม": "ทะเลสาบดำ", "เวลา": "1:24.6", "ยา": "Felix", "คัมภีร์": "Accio x1", "จุด": "ทะเลสาบดำ", "ระดับ": "Epic", "ที่": "ร้านชุด" };
  const SAY = { steal: "มะเขือเทศของคุณที่ เรือนกระจก 3 ถูก Draco เก็บไปแล้ว", escape: "ช้าไป ปลาหลุดแล้ว", feed: "นิฟเฟลอร์ หิวมากแล้ว! ให้อาหารด่วน", nomap: "ไม่มีแผนที่สมบัติในกระเป๋า", pickwarn: "เลือกเมล็ดที่จะปลูกก่อน", clothno: "ยังไม่ได้ใส่อะไรเลย", emoteno: "ทำท่านี้ตรงนี้ไม่ได้", mountno: "เขตนี้ห้ามขี่พาหนะ", seatno: "มีคนนั่งแล้ว", letterno: "ไม่พบจดหมายฉบับนี้แล้ว", dark: "เปิดโหมดมืดแล้ว" };
  const COUNT = new Set(["item", "money", "giftitem", "giftmoney", "taken"]);

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (c, x, f) => { const b = el("button", c, x); b.type = "button"; b.onclick = f; return b; };
  let X = null, root = null, tab = "all", sys = "", q = "", sel = "", draft = null, base = "", refs = {};
  const IC = () => (window.NoteIcons || { names: [], icon: () => "", DEFS: "" });
  const item = (id) => (X ? X.list.find((n) => n.id === id) : null);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const act = (t, d) => SX.act(ID, t, d);

  function pic(v) {
    const s = el("span", "ic");
    if (v.st === 0) { s.style.setProperty("--rb", RB[v.col] || RB.gold); s.innerHTML = IC().icon(v.ic); }
    else if (v.st === 1) { s.classList.add("pp"); s.style.color = PC[v.col]; s.textContent = "ก"; }
    else { s.classList.add("tp"); s.textContent = "━"; }
    return s;
  }
  const toggle = (on, label, f) => { const b = btn(`sw${on ? " on" : ""}`, null, (e) => { e.stopPropagation(); f(!on); }); b.setAttribute("role", "switch"); b.setAttribute("aria-checked", on); b.setAttribute("aria-label", label); return b; };
  const inTab = (n) => tab !== "new" || n.fresh;

  function build() {
    root = el("div", "nt"); root.insertAdjacentHTML("beforeend", IC().DEFS);
    refs = { tabs: el("div", "ntabs"), two: el("div", "two"), sy: el("div", "sy"), rows: el("div"), ed: el("div", "card ed"), q: el("input", "in") };
    refs.q.placeholder = "ค้นหาแจ้งเตือน"; refs.q.setAttribute("aria-label", "ค้นหาแจ้งเตือน"); refs.q.oninput = () => { q = refs.q.value.trim(); rows(); };
    refs.fil = el("div", "fil"); refs.fil.append(refs.q); const l = el("div", "lst"); l.append(refs.fil, refs.rows); refs.two.append(refs.sy, l, refs.ed); root.append(refs.tabs, refs.two);
  }
  function tabs() {
    const n = X.list.filter((x) => x.fresh).length; refs.tabs.replaceChildren();
    for (const [k, t] of [["all", "ทั้งหมด"], ["new", `มาใหม่${n ? ` (${n})` : ""}`], ["fx", "แบบเฉพาะเรื่อง"]]) refs.tabs.append(btn(tab === k ? "on" : "", t, () => { tab = k; sys = ""; q = refs.q.value = ""; if (k === "new") { const f = X.list.find((x) => x.fresh); if (f) pick(f.id, true); } draw(); }));
    refs.two.classList.toggle("fx", tab === "fx"); refs.fil.classList.toggle("gone", tab === "fx");
  }
  function systems() {
    const L = X.list.filter(inTab), S = refs.sy; S.replaceChildren(el("h6", "", "ระบบ"));
    const add = (k, x, c) => { const b = btn(sys === k ? "on" : "", null, () => { sys = k; q = refs.q.value = ""; const f = X.list.find((n) => inTab(n) && (!k || n.sys === k)); if (f) pick(f.id, true); draw(); }); b.setAttribute("aria-pressed", sys === k); b.append(el("span", "", x), el("em", "", c)); S.append(b); };
    add("", "ทั้งหมด", L.length); for (const s of new Set(X.list.map((n) => n.sys))) { const c = L.filter((n) => n.sys === s).length; if (c) add(s, s, c); }
  }
  function rows() {
    const R = refs.rows; R.replaceChildren();
    if (tab === "fx") { for (const f of X.fx) { const r = el("div", `rw${f.on ? "" : " offd"}`), t = el("div", "t"); t.append(el("div", "a", f.name), el("div", "b", f.at)); r.append(t, f.must ? el("span", "v", "เปิดตลอด") : toggle(f.on, f.name, (on) => { f.on = on; rows(); act("toggle", { fx: true, id: f.id, on }); })); R.append(r); } return; }
    const l = X.list.filter((n) => inTab(n) && (!sys || n.sys === sys) && (!q || `${n.name} ${n.cur.text} ${n.sys} ${n.sample || ""}`.includes(q)));
    if (!l.length) R.append(el("div", "empty", tab === "new" && !q ? "ไม่มีแจ้งเตือนใหม่" : "ไม่พบแจ้งเตือนนี้"));
    for (const n of l) {
      const r = el("div", `rw click${n.id === sel ? " sel" : ""}${n.cur.on ? "" : " offd"}`), t = el("div", "t"); r.tabIndex = 0;
      t.append(el("div", "a", n.name), el("div", "b", sys ? SN[n.cur.st] : `${n.sys} · ${SN[n.cur.st]}`)); r.append(pic(n.cur), t); if (n.fresh) r.append(el("span", "nw", "ใหม่"));
      r.append(toggle(n.cur.on, n.name, (on) => { n.cur.on = on; if (draft && sel === n.id) draft.on = on; rows(); act("toggle", { id: n.id, on }); }));
      r.onclick = () => pick(n.id); r.onkeydown = (e) => { if (e.key === "Enter" && e.target === r) pick(n.id); }; R.append(r);
    }
  }
  function pick(id, quiet) { const n = item(id); if (!n) return; sel = id; draft = { ...n.cur }; base = JSON.stringify(n.cur); if (!quiet) { rows(); edit(); } }
  function set(k, v) {
    draft[k] = v;
    if (k === "st") draft.col = v === 0 ? (draft.col === "red" ? "bad" : "good") : v === 1 ? { bad: "red", warn: "red" }[draft.col] || "brown" : "";
    edit();
  }
  function edit() {
    const E = refs.ed, n = item(sel), y = E.scrollTop; E.replaceChildren();
    if (tab === "fx") return void E.append(el("div", "why", "แจ้งเตือนกลุ่มนี้ออกแบบเฉพาะเรื่อง จึงเปลี่ยนรูปแบบไม่ได้ ปิดได้เฉพาะอันที่ไม่จำเป็นต่อการเล่น อันที่เขียนว่าเปิดตลอดปิดไม่ได้ เพราะผู้เล่นจะไม่รู้ว่าเกิดอะไรขึ้น"));
    if (!n || !draft) return void E.append(el("div", "empty", "เลือกแจ้งเตือนทางซ้าย"));
    const d = draft, h = el("div", "eh"), hd = el("div"); hd.append(el("b", "", n.name), el("small", "", `ระบบ${n.sys}`)); h.append(pic(d), hd); if (n.sample) h.append(btn("btn", "เอาออก", () => { act("forget", { id: n.id }); sel = ""; draft = null; })); E.append(h);
    E.append(el("div", "fl", "รูปแบบ")); const S = el("div", "st"); S.style.setProperty("--rb", RB[d.st === 0 ? d.col : "good"]); S.style.setProperty("--pc", PC[d.st === 1 ? d.col : "brown"]);
    SN.forEach((x, i) => { const b = btn(d.st === i ? "on" : "", null, () => d.st !== i && set("st", i)), s = el("span", `sc s${i}`); b.setAttribute("aria-pressed", d.st === i); s.append(el("i")); if (!i) s.append(el("i")); b.append(s, x); S.append(b); }); E.append(S);
    if (d.st < 2) { E.append(el("div", "fl", d.st ? "สีตัวหนังสือ" : "สีริบบิ้น")); const C = el("div", "cl"), K = d.st ? PC : RB; for (const k in K) { const b = btn(d.col === k ? "on" : "", null, () => set("col", k)), i = el("i"); b.setAttribute("aria-pressed", d.col === k); i.style.setProperty("--k", K[k]); b.append(i, CN[k]); C.append(b); } E.append(C); }
    if (d.st === 0) { E.append(el("div", "fl", "ไอคอน")); const G = el("div", "ig"); for (const k of IC().names) { const b = btn(d.ic === k ? "on" : "", null, () => set("ic", k)); b.innerHTML = IC().icon(k); b.title = k; b.setAttribute("aria-label", k); b.setAttribute("aria-pressed", d.ic === k); G.append(b); } E.append(G); }
    E.append(el("div", "fl", "ข้อความ")); const m = el("div", "mx"), i = el("input", "in"); i.value = d.text; i.maxLength = 120; i.setAttribute("aria-label", "ข้อความ"); i.oninput = () => { draft.text = i.value; foot(); }; m.append(i); E.append(m);
    const tk = n.def.text.match(/\{[^}]+\}/g); if (tk) E.append(el("div", "hn", tk[0] === "{ข้อความ}" ? "{ข้อความ} คือข้อความที่ระบบส่งมา ลบแล้วพิมพ์ใหม่ได้ถ้าอยากใช้คำของตัวเอง" : `คำในวงเล็บ ${tk.join(" ")} เกมจะใส่ให้เอง ย้ายที่ได้ แต่อย่าแก้ตัวคำ`)); if (n.sample) E.append(el("div", "hn", `ข้อความที่เจอล่าสุด: ${n.sample}`));
    const l = el("div", "ln"), a = el("label"), s = el("input", "in"); s.type = "number"; s.min = 2; s.max = 20; s.value = d.sec; s.oninput = () => { draft.sec = Math.max(2, Math.min(20, Math.round(Number(s.value)) || 5)); foot(); }; a.append("ขึ้นนาน", s, "วินาที"); l.append(a);
    if (d.st === 1) { const b = el("label"); b.append("กระพริบช้าๆ", toggle(d.bl, "กระพริบช้าๆ", (on) => set("bl", on))); l.append(b); } E.append(l);
    refs.foot = el("div", "ft"); E.append(refs.foot); foot(); E.scrollTop = y;
  }
  function foot() {
    const n = item(sel), f = refs.foot; if (!n || !f) return; f.replaceChildren();
    const t = btn("btn", "ลองดูในเกม", () => { const vars = { ...EX, "ข้อความ": n.sample || SAY[n.id] || n.name }; act("try", { id: n.id, v: draft, vars, qty: COUNT.has(n.id) ? 3 : 0 }); });
    const r = btn("btn", "คืนค่าเริ่มต้น", () => { draft = { ...n.def, on: draft.on }; edit(); }); r.disabled = same({ ...draft, on: 0 }, { ...n.def, on: 0 });
    const s = btn("btn p", "บันทึก", () => { act("save", { id: n.id, v: draft }); }); s.disabled = !n.fresh && same(draft, n.cur); f.append(t, r, el("span"), s);
  }
  function draw() { tabs(); systems(); rows(); edit(); }
  function mount() { const at = document.getElementById("nt-root"); if (!at || !X) return; if (!root) build(); at.replaceWith(root); if (!item(sel)) { sel = ""; if (X.list[0]) pick(X.list[0].id, true); } draw(); }
  SX.registerPage(ID, {
    render: () => { setTimeout(mount, 0); return X ? `<div id="nt-root"></div>` : `<div class="empty">กำลังโหลด…</div>`; },
    data(d) {
      const old = X; X = d; if (!old || !root || !root.isConnected) return true;
      // ค่าบนเซิร์ฟเปลี่ยน: เก็บที่กำลังแก้ค้างไว้ ถ้ายังไม่ได้แก้ก็ใช้ค่าใหม่
      const n = item(sel); if (!n) { draft = null; if (X.list[0]) pick(X.list[0].id, true); } else if (JSON.stringify(draft) === base || same(draft, n.cur)) pick(sel, true); else base = JSON.stringify(n.cur);
      const typing = root.contains(document.activeElement) && document.activeElement.tagName === "INPUT"; if (typing) { tabs(); systems(); rows(); foot(); } else draw(); return false;
    },
  });
  // ไอคอนใช้ชุดเดียวกับบนจอ
  if (!window.NoteIcons) { const s = document.createElement("script"); s.src = "/sixski-hud/ui/note/icons.js"; s.onload = () => { if (root) { root.insertAdjacentHTML("afterbegin", IC().DEFS); if (root.isConnected) draw(); } }; document.head.append(s); }
})();
