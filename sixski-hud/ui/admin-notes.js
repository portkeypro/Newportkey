// =====================================================================
// sixski-hud: หน้า "แจ้งเตือน" ในเมนูแอดมิน (เลือกแบบ สี ไอคอน ข้อความ เวลา ของแจ้งเตือนทุกระบบ)
// =====================================================================
(() => {
  const ID = "notes", SX = window.SX; if (!SX) return;
  const RB = { good: "#35684a", bad: "#8e2f2f", warn: "#b0651f", gold: "#b98f4e" }, PC = { brown: "#4a2c14", red: "#a3170f", blue: "#1d5c96", green: "#1f6b2e" };
  const CN = { good: "เขียว", bad: "แดง", warn: "ส้ม", gold: "ทอง", brown: "น้ำตาล", red: "แดง", blue: "น้ำเงิน", green: "เขียว" };
  const SN = ["ป้ายริบบิ้นซ้าย", "กระดาษล่างจอ", "แถบกลางจอ"];
  // คำตัวอย่างตอนกด "ลองดูในเกม"
  const EX = { "สถานที่": "ห้องโถงใหญ่", "อังกฤษ": "Great Hall", "ของ": "มะเขือเทศ", "จำนวน": "3", "คน": "Draco", "เงิน": "84 ซิกเกิ้ล", "สกุลเงิน": "ซิกเกิ้ล", "สัตว์": "นิฟเฟลอร์", "คำใบ้": "มองหาต้นไม้ที่ไม่มีเงา", "ระยะ": "ใกล้แล้ว", "เลเวล": "6", "บอส": "โทรลล์ภูเขา", "ดันเจียน": "ถ้ำใต้ปราสาท", "สนาม": "ทะเลสาบดำ", "เวลา": "1:24.6", "ยา": "Felix", "คัมภีร์": "Accio x1", "จุด": "ทะเลสาบดำ", "ระดับ": "Epic", "ที่": "ร้านชุด" };
  const SAY = { steal: "มะเขือเทศของคุณที่ เรือนกระจก 3 ถูก Draco เก็บไปแล้ว", escape: "ช้าไป ปลาหลุดแล้ว", feed: "นิฟเฟลอร์ หิวมากแล้ว! ให้อาหารด่วน", nomap: "ไม่มีแผนที่สมบัติในกระเป๋า", pickwarn: "เลือกเมล็ดที่จะปลูกก่อน", clothno: "ยังไม่ได้ใส่อะไรเลย", emoteno: "ทำท่านี้ตรงนี้ไม่ได้", mountno: "เขตนี้ห้ามขี่พาหนะ", seatno: "มีคนนั่งแล้ว", letterno: "ไม่พบจดหมายฉบับนี้แล้ว", dark: "เปิดโหมดมืดแล้ว" };
  const COUNT = new Set(["item", "money", "giftitem", "giftmoney", "taken"]);

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (c, x, f) => { const b = el("button", c, x); b.type = "button"; b.onclick = f; return b; };
  let X = null, root = null, tab = "all", sys = "", q = "", sel = "", draft = null, base = "", refs = {};
  const IC = () => (window.NoteIcons || { names: [], icon: () => "", keyOf: (k) => k, DEFS: "" });
  const item = (id) => (X ? X.list.find((n) => n.id === id) : null);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const act = (t, d) => SX.act(ID, t, d);

  // รูปจากคลังของกระเป๋า (รูปที่เพิ่งเพิ่มก็เห็น ผ่านตัวช่วยของกระเป๋า)
  const imgUrl = (v) => (typeof window.PKBagImg === "function" ? window.PKBagImg(v) : `/Portkey_Bag/ui/${v.split("/").map(encodeURIComponent).join("/")}`);
  function photo(v, bad) { const m = el("img"); m.alt = ""; m.loading = "lazy"; m.onerror = () => { m.onerror = null; bad(m); }; m.src = imgUrl(v); return m; }
  const AUTO = new Set(["item", "giftitem"]);   // ระบบส่งรูปของมาเอง
  let pk = { open: false, q: "" };   // ช่องเลือกรูปจากคลัง
  function pic(v) {
    const s = el("span", "ic");
    if (v.st === 0) { s.style.setProperty("--rb", RB[v.col] || RB.gold); if (v.img) s.append(photo(v.img, () => { s.innerHTML = IC().icon(v.ic); })); else s.innerHTML = IC().icon(v.ic); }
    else if (v.st === 1) { s.classList.add("pp"); s.style.color = PC[v.col]; s.textContent = "ก"; }
    else { s.classList.add("tp"); s.textContent = "━"; }
    return s;
  }
  const toggle = (on, label, f) => { const b = btn(`sw${on ? " on" : ""}`, null, (e) => { e.stopPropagation(); f(!on); }); b.setAttribute("role", "switch"); b.setAttribute("aria-checked", on); b.setAttribute("aria-label", label); return b; };
  const inTab = (n) => tab !== "new" || n.fresh;

  function build() {
    root = el("div", "nt"); root.insertAdjacentHTML("beforeend", IC().DEFS);
    refs = { tabs: el("div", "ntabs"), two: el("div", "nt-g"), sy: el("div", "sy"), rows: el("div"), ed: el("div", "card ed"), q: el("input", "in") };
    refs.q.placeholder = "ค้นหาแจ้งเตือน"; refs.q.setAttribute("aria-label", "ค้นหาแจ้งเตือน"); refs.q.oninput = () => { q = refs.q.value.trim(); rows(); };
    refs.fil = el("div", "fil"); refs.fil.append(refs.q); const l = el("div", "lst"); l.append(refs.fil, refs.rows); refs.two.append(refs.sy, l, refs.ed); root.append(refs.tabs, refs.two);
  }
  function tabs() {
    const n = X.list.filter((x) => x.fresh).length; refs.tabs.replaceChildren();
    for (const [k, t] of [["all", "ทั้งหมด"], ["new", `มาใหม่${n ? ` (${n})` : ""}`], ["rs", "รีเซิร์ฟ"], ["fx", "แบบเฉพาะเรื่อง"], ["sz", "ขนาด"]]) refs.tabs.append(btn(tab === k ? "on" : "", t, () => { tab = k; sys = ""; q = refs.q.value = ""; if (k === "new") { const f = X.list.find((x) => x.fresh); if (f) pick(f.id, true); } draw(); }));
    const wide = tab === "fx" || tab === "rs" || tab === "sz"; refs.two.classList.toggle("nt-w", wide); refs.two.classList.toggle("nt-r", tab === "rs" || tab === "sz"); refs.fil.classList.toggle("gone", wide);
  }
  function systems() {
    const L = X.list.filter(inTab), S = refs.sy; S.replaceChildren(el("h6", "", "ระบบ"));
    const add = (k, x, c) => { const b = btn(sys === k ? "on" : "", null, () => { sys = k; q = refs.q.value = ""; const f = X.list.find((n) => inTab(n) && (!k || n.sys === k)); if (f) pick(f.id, true); draw(); }); b.setAttribute("aria-pressed", sys === k); b.append(el("span", "", x), el("em", "", c)); S.append(b); };
    add("", "ทั้งหมด", L.length); for (const s of new Set(X.list.map((n) => n.sys))) { const c = L.filter((n) => n.sys === s).length; if (c) add(s, s, c); }
  }
  function fxRow(f) {
    const r = el("div", `rw${f.on ? "" : " offd"}`), t = el("div", "t"); t.append(el("div", "a", f.name), el("div", "b", f.at));
    r.append(t, f.must ? el("span", "v", "เปิดตลอด") : toggle(f.on, f.name, (on) => { f.on = on; rows(); act("toggle", { fx: true, id: f.id, on }); })); return r;
  }
  function rows() {
    const R = refs.rows; R.replaceChildren();
    if (tab === "rs") return rsRows(R);
    if (tab === "sz") return szRows(R);
    if (tab === "fx") { for (const f of X.fx) R.append(fxRow(f)); return; }
    const l = X.list.filter((n) => inTab(n) && (!sys || n.sys === sys) && (!q || `${n.name} ${n.cur.text} ${n.sys} ${n.sample || ""}`.includes(q)));
    if (!l.length) R.append(el("div", "empty", tab === "new" && !q ? "ไม่มีแจ้งเตือนใหม่" : "ไม่พบแจ้งเตือนนี้"));
    for (const n of l) {
      const r = el("div", `rw click${n.id === sel ? " sel" : ""}${n.cur.on ? "" : " offd"}`), t = el("div", "t"); r.tabIndex = 0;
      t.append(el("div", "a", n.name), el("div", "b", sys ? SN[n.cur.st] : `${n.sys} · ${SN[n.cur.st]}`)); r.append(pic(n.cur), t); if (n.fresh) r.append(el("span", "nw", "ใหม่"));
      r.append(toggle(n.cur.on, n.name, (on) => { n.cur.on = on; if (draft && sel === n.id) draft.on = on; rows(); act("toggle", { id: n.id, on }); }));
      r.onclick = () => pick(n.id); r.onkeydown = (e) => { if (e.key === "Enter" && e.target === r) pick(n.id); }; R.append(r);
    }
  }
  function pick(id, quiet) { const n = item(id); if (!n) return; if (id !== sel) pk = { open: false, q: "" }; sel = id; draft = { ...n.cur }; base = JSON.stringify(n.cur); if (!quiet) { rows(); edit(); } }
  function set(k, v) {
    draft[k] = v;
    if (k === "st") draft.col = v === 0 ? (draft.col === "red" ? "bad" : "good") : v === 1 ? { bad: "red", warn: "red" }[draft.col] || "brown" : "";
    edit();
  }
  function setPic(img, ic) { if (img) draft.img = img; else delete draft.img; if (ic) draft.ic = ic; if (img) pk = { open: false, q: "" }; edit(); }
  function icons(E, n, d) {
    const now = d.img ? "" : IC().keyOf(d.ic), G = el("div", "ig"), L = X.lib, it = d.img && L && L.find((x) => x[0] === d.img);
    E.append(el("div", "fl", "ไอคอน"));
    for (const k of IC().names) { const b = btn(now === k ? "on" : "", null, () => now !== k && setPic("", k)); b.innerHTML = IC().icon(k); b.title = k; b.setAttribute("aria-label", k); b.setAttribute("aria-pressed", now === k); G.append(b); }
    const R = el("div", "nt-im"), t = el("div", "t"); if (d.img) { const f = el("span", "nt-th"); f.append(photo(d.img, () => { f.textContent = "?"; t.lastChild.textContent = "ไม่พบไฟล์รูปนี้ จะขึ้นไอคอนแทน"; })); R.append(f); }
    t.append(el("div", "a", d.img ? (it ? it[1] : d.img.split("/").pop()) : "ใช้รูปของตัวเองแทนไอคอน"), el("div", "b", d.img ? "รูปจากคลังของกระเป๋า" : "เลือกจากคลังรูปของกระเป๋า")); R.append(t);
    if (d.img) R.append(btn("btn", "ใช้ไอคอนเดิม", () => setPic("")));
    const o = btn("btn", pk.open ? "ปิดคลังรูป" : d.img ? "เปลี่ยนรูป" : "เลือกรูปจากคลัง", () => { pk = { open: !pk.open, q: "" }; edit(); }); o.setAttribute("aria-expanded", pk.open); R.append(o);
    E.append(G, R); if (pk.open) library(E, d);
    if (it && it[2]) E.append(el("div", "hn", "รูปนี้เพิ่งเพิ่มเข้าคลัง ผู้เล่นจะเห็นหลังพิมพ์ ensure Portkey_Bag"));
    if (AUTO.has(n.id)) E.append(el("div", "hn", "ของที่มีรูปอยู่แล้วจะขึ้นรูปของชิ้นนั้น อันที่เลือกตรงนี้ใช้กับของที่ไม่มีรูป"));
  }
  function library(E, d) {
    const W = el("div", "nt-lib"), i = el("input", "in"), G = el("div", "nt-pg"); W.append(i, G); E.append(W);
    i.placeholder = "ค้นหารูป"; i.setAttribute("aria-label", "ค้นหารูป"); i.value = pk.q;
    const fillIn = () => {
      const w = pk.q.trim().toLowerCase(), L = X.lib || [], F = L.filter((x) => !w || `${x[1]} ${x[0]}`.toLowerCase().includes(w)); G.replaceChildren();
      if (!F.length) return void G.append(el("div", "empty", !X.lib ? "เปิดคลังรูปไม่ได้ เพราะ Portkey_Bag ไม่ได้เปิดอยู่" : L.length ? "ไม่พบรูปนี้" : "ยังไม่มีรูปในคลังของกระเป๋า"));
      for (const x of F) { const b = btn(d.img === x[0] ? "on" : "", null, () => setPic(x[0])); b.title = x[1]; b.setAttribute("aria-label", x[1]); b.setAttribute("aria-pressed", d.img === x[0]); b.append(photo(x[0], (m) => { m.style.visibility = "hidden"; }), el("small", "", x[1].replace(/\.\w+$/, ""))); G.append(b); }
    };
    i.disabled = !X.lib || !X.lib.length; i.oninput = () => { pk.q = i.value; fillIn(); }; fillIn();
  }
  function edit() {
    const E = refs.ed, n = item(sel), y = E.scrollTop; if (tab === "sz") return szEdit(E); E.replaceChildren();
    if (tab === "rs") return rsEdit(E);
    if (tab === "fx") return void E.append(el("div", "why", "แจ้งเตือนกลุ่มนี้ออกแบบเฉพาะเรื่อง จึงเปลี่ยนรูปแบบไม่ได้ ปิดได้เฉพาะอันที่ไม่จำเป็นต่อการเล่น อันที่เขียนว่าเปิดตลอดปิดไม่ได้ เพราะผู้เล่นจะไม่รู้ว่าเกิดอะไรขึ้น"));
    if (!n || !draft) return void E.append(el("div", "empty", "เลือกแจ้งเตือนทางซ้าย"));
    const d = draft, h = el("div", "eh"), hd = el("div"); hd.append(el("b", "", n.name), el("small", "", `ระบบ${n.sys}`)); h.append(pic(d), hd); if (n.sample) h.append(btn("btn", "เอาออก", () => { act("forget", { id: n.id }); sel = ""; draft = null; })); E.append(h);
    E.append(el("div", "fl", "รูปแบบ")); const S = el("div", "st"); S.style.setProperty("--rb", RB[d.st === 0 ? d.col : "good"]); S.style.setProperty("--pc", PC[d.st === 1 ? d.col : "brown"]);
    SN.forEach((x, i) => { const b = btn(d.st === i ? "on" : "", null, () => d.st !== i && set("st", i)), s = el("span", `sc s${i}`); b.setAttribute("aria-pressed", d.st === i); s.append(el("i")); if (!i) s.append(el("i")); b.append(s, x); S.append(b); }); E.append(S);
    if (d.st < 2) { E.append(el("div", "fl", d.st ? "สีตัวหนังสือ" : "สีริบบิ้น")); const C = el("div", "cl"), K = d.st ? PC : RB; for (const k in K) { const b = btn(d.col === k ? "on" : "", null, () => set("col", k)), i = el("i"); b.setAttribute("aria-pressed", d.col === k); i.style.setProperty("--k", K[k]); b.append(i, CN[k]); C.append(b); } E.append(C); }
    if (d.st === 0) icons(E, n, d);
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
  // ---------------- แท็บ "รีเซิร์ฟ": ข้อความทุกอันที่ขึ้นก่อนรี / ปิดเซิร์ฟ ----------------
  // d = ที่กำลังแก้ { id, T: ข้อความ, S: รูปแบบทีละตัว {w, i, c} } · ริบบิ้นใช้ตัวอย่างและแถบเครื่องมือหน้าตาเดียวกับหน้า "ประกาศ"
  const BASE = "/sixski-hud/ui/note/", SAMPLE = { "เวลา": "06:00", "นาที": "15" }, GROUP = { ban: "ริบบิ้นประกาศ", flag: "ธงแดงใต้นาฬิกา", chat: "แชทและ Discord" };
  let rs = null, rsOld = "", lib = "", rsSel = [0, 0], tx = null, rr = {};
  const rsItem = (id) => X.rs.find((r) => r.id === id);
  const runs = () => { const o = []; for (let i = 0; i < rs.T.length; i++) { const s = rs.S[i] || {}, r = [1, s.w || "", s.i ? 1 : 0, s.c || ""], l = o[o.length - 1]; if (l && l[1] === r[1] && l[2] === r[2] && l[3] === r[3]) l[0]++; else o.push(r); } return o; };
  const styled = () => rs.S.some((s) => s && (s.w || s.i || s.c));
  const rsVal = () => ({ text: rs.T, st: styled() ? runs() : null });
  const rsKey = () => JSON.stringify([rs.T.trim(), styled() ? runs() : null]);
  function rsLoad(id, v) { const S = []; for (const r of v.st || []) for (let i = 0; i < r[0]; i++) S.push({ w: r[1], i: r[2], c: r[3] }); rs = { id, T: v.text, S }; rsSel = [0, 0]; }
  function rsPick(id) { rsLoad(id, rsItem(id).cur); rsOld = rsKey(); }
  function rsRows(R) {
    if (!rs || !rsItem(rs.id)) rsPick(X.rs[0].id);
    for (const f of X.fx) if (/^rs/.test(f.id) && !f.must) R.append(fxRow(f));
    let g = ""; for (const r of X.rs) {
      if (r.as !== g) { g = r.as; R.append(el("div", "gh", GROUP[g])); }
      const w = el("div", `rw click${r.id === rs.id ? " sel" : ""}`), t = el("div", "t"); w.tabIndex = 0; t.append(el("div", "a", r.name), el("div", "b", r.cur.text)); w.append(t); if (r.cur.text !== r.def || r.cur.st) w.append(el("span", "v", "แก้แล้ว"));
      w.onclick = () => { rsPick(r.id); rows(); edit(); }; w.onkeydown = (e) => { if (e.key === "Enter") w.onclick(); }; R.append(w);
    }
  }
  function libs() {
    if (lib) return; lib = "loading"; const css = el("link"); css.rel = "stylesheet"; css.href = `${BASE}pridi-x.css`; document.head.append(css);
    const add = (f) => new Promise((ok, no) => { const s = el("script"); s.src = BASE + f; s.onload = ok; s.onerror = no; document.head.append(s); });
    const end = (v) => { lib = v; if (tab === "rs" && root && root.isConnected) edit(); };
    (window.NoteCore && window.NoteCore.fillRs ? Promise.resolve() : add("core.js")).then(() => (window.NoteRibbon ? null : add("ribbon.js"))).then(() => end(window.NoteCore && window.NoteRibbon ? "ok" : "fail"), () => end("fail"));
  }
  function rsEdit(E) {
    const r = rsItem(rs.id), h = el("div", "eh"), hd = el("div"); hd.append(el("b", "", r.name), el("small", "", r.at)); h.append(hd); E.append(h); rr = {}; tx = null; refs.foot = null;
    if (r.rich) libs();
    const fancy = r.rich && lib === "ok", box = el("div", "ann rse");
    if (r.rich && lib === "loading") return void E.append(el("div", "empty", "กำลังโหลด…"));
    if (fancy) { rr.pv = el("div", "pv"); rr.ban = el("div"); rr.ban.id = "ban"; rr.pv.append(rr.ban); rr.pg = el("div", "pg2"); rr.bar = el("div", "bar2"); box.append(el("div", "fl", "ตัวอย่างที่ผู้เล่นจะเห็น"), rr.pv, rr.pg, el("div", "fl", "ข้อความ"), rr.bar, rich(r)); }
    else { const i = el("input", "in"); i.value = rs.T; i.maxLength = r.max; i.setAttribute("aria-label", "ข้อความ"); i.oninput = () => { rs.T = i.value; rs.S = []; rsFoot(); }; box.append(el("div", "fl", "ข้อความ"), i); }
    E.append(box);
    if (r.vars.length) E.append(el("div", "hn", `คำในวงเล็บ ${r.vars.join(" ")} ระบบจะใส่ตัวเลขจริงให้เอง ย้ายที่ได้ แต่อย่าแก้ตัวคำ`));
    if (fancy) E.append(el("div", "hn", "กด Enter ขึ้นบรรทัดใหม่ได้ แผ่นละไม่เกิน 3 บรรทัด ในแชทจะเป็นบรรทัดเดียว"));
    if (r.max < 40) E.append(el("div", "hn", `ธงแคบ ใส่ได้ไม่เกิน ${r.max} ตัวอักษร ถ้ายาวตัวหนังสือจะเล็กลงเอง`));
    rr.foot = el("div", "ft"); E.append(rr.foot); paint(); look();
  }
  // ช่องพิมพ์ที่จัดรูปแบบทีละคำได้
  function rich(r) {
    tx = el("div"); tx.id = "tx"; tx.contentEditable = "true"; tx.spellcheck = false; tx.setAttribute("role", "textbox"); tx.setAttribute("aria-label", "ข้อความ");
    tx.addEventListener("input", () => {
      let t = "", n; const st = [], w = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT);
      while ((n = w.nextNode())) { let p = n.parentNode; while (p !== tx && !p._s) p = p.parentNode; const v = n.data.replace(/\r/g, " "); t += v; for (let i = 0; i < v.length; i++) st.push(p._s || {}); }
      rs.T = t; rs.S = st; rsSel = offs(); if (t.length > r.max) { rs.T = t.slice(0, r.max); rs.S = st.slice(0, r.max); const p = Math.min(rsSel[0], r.max); paint(); put(p, p); } look();
    });
    tx.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); return insert("\n", r.max); } if (!(e.ctrlKey || e.metaKey) || !["KeyB", "KeyI", "KeyU"].includes(e.code)) return; e.preventDefault(); if (e.code === "KeyB") apply("w", every("w", "b") ? "" : "b"); else if (e.code === "KeyI") apply("i", every("i", 1) ? 0 : 1); });
    tx.addEventListener("paste", (e) => { e.preventDefault(); const t = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"); if (t.includes("\n")) insert(t, r.max); else document.execCommand("insertText", false, t); });
    tx.addEventListener("drop", (e) => e.preventDefault());
    return tx;
  }
  document.addEventListener("selectionchange", () => { if (!tx || !tx.isConnected || !tx.contains(getSelection().anchorNode)) return; const n = offs(); if (n[0] !== rsSel[0] || n[1] !== rsSel[1]) { rsSel = n; bar(); } });
  const css = (r) => `font-style:${r[2] ? "italic" : "normal"};font-weight:${window.NoteCore.WEIGHT[r[1]]};color:${window.NoteCore.INK[r[3]]}`;
  function paint() { if (!tx) return; tx.replaceChildren(); let at = 0; for (const r of runs()) { const e = el("i", "", rs.T.slice(at, at + r[0])); e._s = { w: r[1], i: r[2], c: r[3] }; e.style.cssText = css(r); tx.append(e); at += r[0]; } if (rs.T.endsWith("\n")) tx.append(el("br")); }   // br = ที่ให้เคอร์เซอร์ลงในบรรทัดว่างท้ายสุด
  function offs() { const s = getSelection(); if (!s.rangeCount || !tx.contains(s.anchorNode)) return rsSel; const r = s.getRangeAt(0), a = document.createRange(); a.selectNodeContents(tx); a.setEnd(r.startContainer, r.startOffset); const b = a.toString().length; return [b, b + r.toString().length]; }
  function put(a, b) { const f = (o) => { const w = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT); let n, l; while ((n = w.nextNode())) { l = n; if (o <= n.length) return [n, o]; o -= n.length; } return l ? [l, l.length] : [tx, 0]; }, r = document.createRange(), s = getSelection(); r.setStart(...f(a)); r.setEnd(...f(b)); s.removeAllRanges(); s.addRange(r); }
  // แทรกข้อความตรงเคอร์เซอร์เอง (Enter / วางหลายบรรทัด)
  function insert(x, max) {
    const [a, b] = offs(), s = rs.S[a - 1] || rs.S[b] || {}, v = x.slice(0, Math.max(0, max - (rs.T.length - (b - a)))), at = a + v.length;
    rs.T = rs.T.slice(0, a) + v + rs.T.slice(b); rs.S = Array.from({ length: rs.T.length }, (_, i) => (i < a ? rs.S[i] : i < at ? s : rs.S[i - v.length + b - a]) || {});
    const y = tx.scrollTop; paint(); put(at, at); rsSel = [at, at]; tx.scrollTop = rs.T.length === at ? tx.scrollHeight : y; look();
  }
  const span = () => (rsSel[0] === rsSel[1] ? [0, rs.T.length] : rsSel);   // ไม่คลุมคำ = ทั้งข้อความ
  const every = (k, v) => { const [a, b] = span(); if (a >= b) return false; for (let i = a; i < b; i++) if (((rs.S[i] || {})[k] || "") !== v) return false; return true; };
  function apply(k, v) { const [a, b] = span(), c = rsSel; for (let i = a; i < b; i++) rs.S[i] = { ...rs.S[i], [k]: v }; paint(); tx.focus(); put(c[0], c[1]); rsSel = c; look(); }
  function bar() {
    if (!rr.bar) return; const C = window.NoteCore; rr.bar.replaceChildren();
    const group = (n) => { const e = el("div", "gr"); e.append(el("small", "", n)); rr.bar.append(e); return e; };
    const bt = (p, x, on, f, label) => { const b = btn(on ? "on" : "", x, f); b.disabled = !rs.T; b.setAttribute("aria-pressed", on); if (label) { b.title = label; b.setAttribute("aria-label", label); } b.onmousedown = (e) => e.preventDefault(); p.append(b); return b; };
    const w = group("ความหนา"); for (const [k, x] of [["l", "ตัวบาง"], ["", "ปกติ"], ["b", "ตัวหนา"]]) bt(w, x, every("w", k), () => apply("w", k)).style.fontWeight = C.WEIGHT[k];
    const i = group("เอียง"), it = every("i", 1); bt(i, "ตัวเอียง", it, () => apply("i", it ? 0 : 1)).style.fontStyle = "italic";
    const c = group("สี"); for (const k of Object.keys(C.INK)) { const b = bt(c, "", every("c", k), () => apply("c", k), C.INK_TH[k]), d = el("i"); b.classList.add("k"); d.style.setProperty("--k", C.INK[k]); b.append(d); }
  }
  // ข้อความยาวเกิน 3 บรรทัด = ขึ้นต่อกันหลายแผ่น กดดูทีละแผ่นได้
  function pager(n) {
    rr.pg.replaceChildren(); rr.pg.hidden = n < 2; if (n < 2) return;
    const b = (x, d, l) => { const e = btn("btn", x, () => { rr.at += d; look(); }); e.disabled = rr.at + d < 0 || rr.at + d >= n; e.setAttribute("aria-label", l); return e; };
    rr.pg.append(`ขึ้นต่อกัน ${n} แผ่น`, b("‹", -1, "แผ่นก่อน"), `${rr.at + 1} / ${n}`, b("›", 1, "แผ่นถัดไป"));
  }
  function look() {
    if (rr.ban) { const v = rs.T.trim() ? window.NoteCore.fillRs(rsVal(), SAMPLE) : null; if (v) { rr.ban.style.zoom = 1; const ps = window.NoteRibbon.pages(rr.ban, v.text, v.st, BASE); rr.at = Math.min(rr.at || 0, ps.length - 1); window.NoteRibbon.page(rr.ban, ps[rr.at].text, v.st, ps[rr.at].from, BASE); pager(ps.length); const w = rr.ban.offsetWidth; if (w && rr.pv.clientWidth) rr.ban.style.zoom = Math.min(0.9, (rr.pv.clientWidth - 16) / w, (rr.pv.clientHeight - 10) / rr.ban.offsetHeight); } else { rr.ban.style.display = "none"; pager(0); } bar(); }
    rsFoot();
  }
  function rsFoot() {
    const r = rsItem(rs.id), f = rr.foot; if (!r || !f) return; f.replaceChildren(); const no = !rs.T.trim();
    const t = btn("btn", r.as === "chat" ? "ลองดูในแชท" : "ลองดูในเกม", () => act("rsTry", { id: r.id, v: rsVal() })), d = btn("btn", "คืนค่าเริ่มต้น", () => { rsLoad(r.id, { text: r.def, st: null }); edit(); }), s = btn("btn p", "บันทึก", () => act("rsSave", { id: r.id, v: rsVal() }));
    t.disabled = no; d.disabled = rs.T === r.def && !styled(); s.disabled = no || rsKey() === rsOld; f.append(t, d, el("span"), s);
  }

  // ---------------- แท็บ "ขนาด": ปรับ % ทีละกลุ่ม ----------------
  // szD = { id: % } ที่ปรับแล้วยังไม่บันทึก · ตัวอย่าง = หน้าแจ้งเตือนของจริงในกรอบ ตัดมาเฉพาะตรงที่ป้ายขึ้น
  let szD = {}, szId = "ban", sz = null, szNum = {};
  const szItem = (id) => X.sizes.find((z) => z.id === id), szPct = (id) => (szD[id] != null ? szD[id] : szItem(id).cur);
  function szSet(id, v) {
    const r = X.range, n = Math.min(r.max, Math.max(r.min, v)); if (n === szItem(id).cur) delete szD[id]; else szD[id] = n;
    const swap = szId !== id; szId = id; if (swap) { for (const k in szNum) szNum[k].row.classList.toggle("sel", k === id); }
    szNums(); szLook();
  }
  function szNums() { const r = X.range; for (const k in szNum) { const v = szPct(k), x = szNum[k]; x.b.textContent = `${v}%`; x.lo.disabled = v <= r.min; x.hi.disabled = v >= r.max; } }
  function szRows(R) {
    szNum = {}; for (const z of X.sizes) {
      const w = el("div", `rw click${z.id === szId ? " sel" : ""}`), t = el("div", "t"), g = el("div", "nt-pm"), b = el("b"), step = (d, l) => { const e = btn("btn", d < 0 ? "−" : "+", (ev) => { ev.stopPropagation(); szSet(z.id, szPct(z.id) + d * X.range.step); }); e.setAttribute("aria-label", `${l}${z.name}`); return e; };
      const lo = step(-1, "ลดขนาด"), hi = step(1, "เพิ่มขนาด"); g.append(lo, b, hi); t.append(el("div", "a", z.name), el("div", "b", z.at)); w.append(t, g); w.tabIndex = 0;
      w.onclick = () => szSet(z.id, szPct(z.id)); w.onkeydown = (e) => { if (e.key === "Enter" && e.target === w) w.onclick(); }; szNum[z.id] = { b, lo, hi, row: w }; R.append(w);
    }
    szNums();
  }
  function szEdit(E) {
    if (!sz) {
      const r = X.range; sz = { box: el("div", "nt-sz"), h: el("b"), v: el("b", "n"), pv: el("div", "nt-szp"), no: el("div", "no", "ดูตัวอย่างได้ด้วยปุ่ม ลองดูในเกม"), fr: el("iframe"), s: el("input"), ft: el("div", "ft"), ok: false };
      const h = el("div", "eh"), d = el("div"), l = el("div", "nt-szr"); d.append(sz.h, el("small", "", `ปรับได้ ${r.min} ถึง ${r.max}% ทีละ ${r.step}%`)); h.append(d);
      sz.s.type = "range"; sz.s.min = r.min; sz.s.max = r.max; sz.s.step = r.step; sz.s.oninput = () => szSet(szId, Number(sz.s.value)); l.append(el("span", "", `${r.min}%`), sz.s, el("span", "", `${r.max}%`), sz.v);
      sz.no.hidden = true; sz.fr.tabIndex = -1; sz.fr.setAttribute("aria-hidden", "true"); sz.fr.onload = () => { let w = null; try { w = sz.fr.contentWindow; } catch { /* อ่านไม่ได้ */ } sz.ok = !!(w && w.__notes); sz.no.hidden = sz.ok; sz.fr.style.visibility = sz.ok ? "" : "hidden"; if (sz.ok) szLook(); };
      sz.fr.src = "/sixski-hud/ui/notes.html"; sz.pv.append(sz.fr, sz.no); sz.box.append(h, el("div", "fl", "ตัวอย่างที่ผู้เล่นจะเห็น"), sz.pv, l, el("div", "hn", "100% คือขนาดที่ออกแบบไว้ครั้งแรก กดบันทึกแล้วทุกคนเห็นขนาดใหม่ทันที"), sz.ft);
    }
    if (sz.box.parentNode !== E || E.childNodes.length !== 1) { refs.foot = null; rr = {}; tx = null; E.replaceChildren(sz.box); }
    szLook();
  }
  const SZ_EL = { ban: "#ban", list: "#list .n:last-child", low: "#low .p", flag: "#rsf", tape: "#fir", side: "#rac", clue: "#clu" };
  function szLook() {
    if (!sz) return; const z = szItem(szId), v = szPct(szId); sz.h.textContent = `ขนาด: ${z.name}`; sz.v.textContent = `${v}%`; sz.s.value = v; sz.s.setAttribute("aria-label", `ขนาด${z.name}`); szFoot();
    if (!sz.ok) return;
    try {
      const w = sz.fr.contentWindow, em = (n, d) => w.dispatchEvent(new w.CustomEvent(n, { detail: JSON.stringify(d) }));
      em("n:dark", { on: !!document.documentElement.dataset.dark }); em("n:try", { size: { id: szId, pct: v }, hold: true });
      // เลื่อนกรอบไปตรงที่ป้ายขึ้น (จอจำลอง 1600x900)
      const e = w.document.querySelector(SZ_EL[szId]), b = e ? e.getBoundingClientRect() : { left: 0, right: 0, top: 0, bottom: 0 }, W = sz.pv.clientWidth, Hh = sz.pv.clientHeight, s = (szId === "side" ? 0.38 : 0.62) * Math.min(1, W / 600), mid = (a, c, view, all) => Math.max(0, Math.min(all - view, (a + c) / 2 - view / 2));
      sz.fr.style.transform = `scale(${s}) translate(${-mid(b.left, b.right, W / s, 1600)}px,${-mid(b.top, b.bottom, Hh / s, 900)}px)`;
    } catch { sz.ok = false; sz.no.hidden = false; sz.fr.style.visibility = "hidden"; }
  }
  function szFoot() {
    const z = szItem(szId), v = szPct(szId), f = sz.ft; f.replaceChildren();
    const d = btn("btn", "คืนค่าเริ่มต้น", () => szSet(z.id, z.def)), s = btn("btn p", "บันทึก", () => act("sizeSave", { v: { ...szD } })); d.disabled = v === z.def; s.disabled = !Object.keys(szD).length;
    f.append(btn("btn", "ลองดูในเกม", () => act("sizeTry", { id: z.id, pct: szPct(z.id) })), d, el("span"), s);
  }

  function draw() { tabs(); systems(); rows(); edit(); }
  function mount() { const at = document.getElementById("nt-root"); if (!at || !X) return; if (!root) build(); at.replaceWith(root); if (!item(sel)) { sel = ""; if (X.list[0]) pick(X.list[0].id, true); } draw(); }
  SX.registerPage(ID, {
    render: () => { setTimeout(mount, 0); return X ? `<div id="nt-root"></div>` : `<div class="empty">กำลังโหลด…</div>`; },
    data(d) {
      const old = X; X = d; if (!old || !root || !root.isConnected) return true;
      // ค่าบนเซิร์ฟเปลี่ยน: เก็บที่กำลังแก้ค้างไว้ ถ้ายังไม่ได้แก้ก็ใช้ค่าใหม่
      const n = item(sel); if (!n) { draft = null; if (X.list[0]) pick(X.list[0].id, true); } else if (JSON.stringify(draft) === base || same(draft, n.cur)) pick(sel, true); else base = JSON.stringify(n.cur);
      if (rs) { const r = X.rs.find((x) => x.id === rs.id); if (!r) rs = null; else if (rsKey() === rsOld) rsPick(r.id); else { const k = rs, s = rsSel; rsPick(r.id); rs = k; rsSel = s; } }
      for (const k in szD) if (!szItem(k) || szD[k] === szItem(k).cur) delete szD[k];
      if (tab === "sz") { tabs(); szNums(); szLook(); return false; }
      if (tab === "rs" && root.contains(document.activeElement) && (document.activeElement === tx || document.activeElement.tagName === "INPUT")) { tabs(); rows(); rsFoot(); return false; }
      const typing = root.contains(document.activeElement) && document.activeElement.tagName === "INPUT"; if (typing) { tabs(); systems(); rows(); foot(); } else draw(); return false;
    },
  });
  // ไอคอนใช้ชุดเดียวกับบนจอ
  if (!window.NoteIcons) { const s = document.createElement("script"); s.src = "/sixski-hud/ui/note/icons.js"; s.onload = () => { if (root) { root.insertAdjacentHTML("afterbegin", IC().DEFS); if (root.isConnected) draw(); } }; document.head.append(s); }
})();
