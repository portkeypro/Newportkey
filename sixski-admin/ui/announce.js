// =====================================================================
// SIXSKI_Admin: หน้า "ประกาศ" (v1.18.0) พิมพ์ + เลือกตัวหนา/บาง/เอียง/สี ทีละคำ พร้อมตัวอย่างริบบิ้นจริง
// ใช้ริบบิ้นและสีชุดเดียวกับบนจอผู้เล่นจาก sixski-hud (โหลดไม่ได้ = ช่องพิมพ์ธรรมดาแบบเดิม)
// =====================================================================
(() => {
  const BASE = "/sixski-hud/ui/note/", MAX = 300, plain = RENDER.announce;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let state = "", root = null, X = null, T = "", ST = [], pageNo = 0, sel = [0, 0]; // state: "" ยังไม่โหลด / loading / ok / fail
  const R = {};

  function loadLibs() {
    if (state) return; state = "loading";
    if (!document.querySelector('link[href*="font-read.css"]')) { const css = el("link"); css.rel = "stylesheet"; css.href = `${BASE}pridi-x.css`; document.head.append(css); }   // เว็บคุมเซิร์ฟไม่มีฟอนต์กลาง
    const add = (f) => new Promise((ok, no) => { const s = el("script"); s.src = BASE + f; s.onload = ok; s.onerror = no; document.head.append(s); });
    const done = (v) => { state = v; if (S.page === "announce") renderAll(); };
    (window.NoteCore ? Promise.resolve() : add("core.js")).then(() => (window.NoteRibbon ? null : add("ribbon.js"))).then(() => done(window.NoteCore && window.NoteRibbon ? "ok" : "fail"), () => done("fail"));
  }

  // ---------------- รูปแบบตัวอักษร: ST = ทีละตัว {w: "l"|"b", i: 1, c: สี, z: ขนาด 1|2} ----------------
  // ตัวละช่วงสำหรับส่ง/วาด: [[จำนวน, น้ำหนัก, เอียง, สี, ขนาด]]
  function runs(from = 0) {
    const out = [];
    for (let i = from; i < T.length; i++) { const s = ST[i] || {}, r = [1, s.w || "", s.i ? 1 : 0, s.c || "", ...(s.z ? [s.z] : [])], l = out[out.length - 1]; if (l && l[1] === r[1] && l[2] === r[2] && l[3] === r[3] && l[4] === r[4]) l[0]++; else out.push(r); }
    return out;
  }
  function paint() {
    X.replaceChildren(); let at = 0;
    for (const r of runs()) { const e = el("i", "", T.slice(at, at + r[0])); e._s = { w: r[1], i: r[2], c: r[3], z: r[4] }; e.style.cssText = NoteCore.runCss(r); X.append(e); at += r[0]; }
    if (T.endsWith("\n")) X.append(el("br"));   // บรรทัดว่างท้ายสุดต้องมีที่ให้เคอร์เซอร์ลง
  }
  // อ่านกลับจากช่องพิมพ์ ตัวที่พิมพ์เพิ่มได้รูปแบบเดียวกับคำที่พิมพ์ต่อ
  function read() {
    let t = "", n; const st = [], w = document.createTreeWalker(X, NodeFilter.SHOW_TEXT);
    while ((n = w.nextNode())) { let p = n.parentNode; while (p !== X && !p._s) p = p.parentNode; const s = p._s || {}, v = n.data.replace(/\r/g, " "); t += v; for (let i = 0; i < v.length; i++) st.push(s); }
    T = t; ST = st;
  }
  function offsets() {
    const s = getSelection(); if (!s.rangeCount || !X.contains(s.anchorNode)) return sel;
    const r = s.getRangeAt(0), a = document.createRange(); a.selectNodeContents(X); a.setEnd(r.startContainer, r.startOffset);
    const b = a.toString().length; return [b, b + r.toString().length];
  }
  function place(a, b) {
    const f = (o) => { const w = document.createTreeWalker(X, NodeFilter.SHOW_TEXT); let n, l; while ((n = w.nextNode())) { l = n; if (o <= n.length) return [n, o]; o -= n.length; } return l ? [l, l.length] : [X, 0]; };
    const r = document.createRange(), s = getSelection(); r.setStart(...f(a)); r.setEnd(...f(b)); s.removeAllRanges(); s.addRange(r);
  }
  // แทรกข้อความตรงเคอร์เซอร์เอง (Enter / วางหลายบรรทัด) ได้รูปแบบเดียวกับตัวก่อนหน้า
  function insert(x) {
    const [a, b] = offsets(), s = ST[a - 1] || ST[b] || {}, v = x.slice(0, Math.max(0, MAX - (T.length - (b - a))));
    if (v.length < x.length) toast("พิมพ์ได้ไม่เกิน 300 ตัวอักษร", false);
    T = T.slice(0, a) + v + T.slice(b); ST.splice(a, b - a, ...Array.from({ length: v.length }, () => s));
    const y = X.scrollTop; paint(); place(a + v.length, a + v.length); sel = [a + v.length, a + v.length]; X.scrollTop = T.length === sel[0] ? X.scrollHeight : y; draw();
  }
  const range = () => (sel[0] === sel[1] ? [0, T.length] : sel); // ไม่คลุมคำ = ทั้งข้อความ
  const every = (k, v) => { const [a, b] = range(); if (a >= b) return false; for (let i = a; i < b; i++) if (((ST[i] || {})[k] || "") !== v) return false; return true; };
  function apply(k, v) { const [a, b] = range(), [c, d] = sel; for (let i = a; i < b; i++) ST[i] = { ...ST[i], [k]: v }; paint(); X.focus(); place(c, d); draw(); }

  // ---------------- วาด ----------------
  function build() {
    root = el("div", "ann"); const fl = (x) => el("div", "fl", x), pv = el("div", "pv"), hn = el("div", "hn"), ft = el("div", "ft"), b = (c, x, f) => { const e = el("button", c, x); e.type = "button"; e.onclick = f; return e; };
    R.ban = el("div"); R.ban.id = "ban"; R.no = el("div", "no", "พิมพ์ข้อความด้านล่าง ตัวอย่างจะขึ้นตรงนี้"); R.pg = el("div", "pg2"); R.bar = el("div", "bar2"); R.ct = el("span");
    X = el("div"); X.id = "tx"; X.contentEditable = "true"; X.spellcheck = false; X.dataset.p = "พิมพ์ข้อความประกาศ..."; X.setAttribute("role", "textbox"); X.setAttribute("aria-label", "ข้อความประกาศ");
    R.rs = b("btn", "ล้างรูปแบบ", () => { ST = ST.map(() => ({})); paint(); draw(); });
    R.tr = b("btn", "ลองดูในเกม (เห็นคนเดียว)", () => send("annTry"));
    R.go = b("btn p", "ส่งประกาศ", () => { send("announce"); T = ""; ST = []; sel = [0, 0]; paint(); draw(); });
    pv.append(R.ban, R.no); hn.append(el("span", "", "กด Enter ขึ้นบรรทัดใหม่ แผ่นละไม่เกิน 3 บรรทัด · ลากคลุมคำแล้วกดรูปแบบ ถ้าไม่คลุม จะเปลี่ยนทั้งข้อความ"), R.ct); ft.append(R.rs, el("span"), R.tr, R.go);
    root.append(fl("ตัวอย่างที่ผู้เล่นจะเห็น"), pv, R.pg, fl("ข้อความ"), R.bar, X, hn, ft);
    X.addEventListener("input", () => { read(); if (T.length > MAX) { const p = Math.min(offsets()[0], MAX); T = T.slice(0, MAX); ST = ST.slice(0, MAX); paint(); place(p, p); toast("พิมพ์ได้ไม่เกิน 300 ตัวอักษร", false); } if (!T) X.replaceChildren(); sel = offsets(); draw(); });
    X.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); return insert("\n"); }
      if (!(e.ctrlKey || e.metaKey) || !["KeyB", "KeyI", "KeyU"].includes(e.code)) return;
      e.preventDefault(); if (!T || e.code === "KeyU") return;
      if (e.code === "KeyB") apply("w", every("w", "b") ? "" : "b"); else apply("i", every("i", 1) ? 0 : 1);
    });
    X.addEventListener("paste", (e) => { e.preventDefault(); const t = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"); if (t.includes("\n")) insert(t); else document.execCommand("insertText", false, t); });
    X.addEventListener("drop", (e) => e.preventDefault());
    document.addEventListener("selectionchange", () => { if (!root.isConnected || !X.contains(getSelection().anchorNode)) return; const n = offsets(); if (n[0] !== sel[0] || n[1] !== sel[1]) { sel = n; bar(); } });
  }
  function bar() {
    R.bar.replaceChildren();
    const group = (n) => { const e = el("div", "gr"); e.append(el("small", "", n)); R.bar.append(e); return e; };
    // mousedown กันไว้ไม่ให้คำที่คลุมหลุด
    const bt = (p, x, on, f, label) => { const b = el("button", on ? "on" : "", x); b.type = "button"; b.disabled = !T; b.setAttribute("aria-pressed", on); if (label) { b.title = label; b.setAttribute("aria-label", label); } b.onmousedown = (e) => e.preventDefault(); b.onclick = f; p.append(b); return b; };
    const z = group("ขนาด"); NoteCore.BIG_TH.forEach((x, k) => bt(z, x, every("z", k || ""), () => apply("z", k)));
    const w = group("ความหนา"); for (const [k, x] of [["l", "ตัวบาง"], ["", "ปกติ"], ["b", "ตัวหนา"]]) bt(w, x, every("w", k), () => apply("w", k)).style.fontWeight = NoteCore.WEIGHT[k];
    const i = group("เอียง"), it = every("i", 1); bt(i, "ตัวเอียง", it, () => apply("i", it ? 0 : 1)).style.fontStyle = "italic";
    const c = group("สี"); c.classList.add("ln"); for (const k of Object.keys(NoteCore.INK)) { const b = bt(c, "", every("c", k), () => apply("c", k), NoteCore.INK_TH[k]), d = el("i"); b.classList.add("k"); d.style.setProperty("--k", NoteCore.INK[k]); b.append(d); }
  }
  const lead = () => T.length - T.trimStart().length;
  function draw() {
    const t = T.trim(), st = runs(lead()), ps = t ? NoteRibbon.pages(R.ban, t, st, BASE) : [];
    pageNo = Math.max(0, Math.min(pageNo, ps.length - 1)); R.no.classList.toggle("hidden", !!ps.length);
    if (ps.length) NoteRibbon.page(R.ban, ps[pageNo].text, st, ps[pageNo].from, BASE); else R.ban.style.display = "none";
    R.pg.replaceChildren();
    if (ps.length > 1) { const b = (x, d, l) => { const e = el("button", "btn", x); e.type = "button"; e.disabled = pageNo + d < 0 || pageNo + d >= ps.length; e.setAttribute("aria-label", l); e.onclick = () => { pageNo += d; draw(); }; return e; }; R.pg.append(`ข้อความยาว จะขึ้นต่อกัน ${ps.length} แผ่น`, b("‹", -1, "แผ่นก่อน"), `${pageNo + 1} / ${ps.length}`, b("›", 1, "แผ่นถัดไป")); }
    R.ct.textContent = `${T.length} / ${MAX}`; R.tr.disabled = R.go.disabled = !t; R.rs.disabled = !ST.some((s) => s && (s.w || s.i || s.c || s.z)); bar();
  }
  function send(type) { const text = T.trim(); if (text) emit(type, { text, st: runs(lead()) }); }
  function mount() { const at = $("ann-root"); if (!at) return; if (!root) build(); at.replaceWith(root); draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (root.isConnected) draw(); }); }

  RENDER.announce = () => {
    if (state === "fail") return plain();
    if (state !== "ok") { loadLibs(); return `<div class="empty">กำลังโหลด…</div>`; }
    setTimeout(mount, 0); return `<div id="ann-root"></div>`;
  };
})();
