// =====================================================================
// Portkey_Farm v3.0.0: ตัวเชื่อมหน้า 🌱 ฟาร์ม เข้ากับเมนู ADMIN ของ sixski-admin (v1.9.1+, ปุ่ม Home)
// จำลอง window.PKAdmin (แบบเมนู F6 ของ Portkey_Admin เดิม) แล้วโหลด admin-ext.js ตัวเดิมเข้ามา
// แท็บย่อย: 📋 แม่แบบกระถาง · 🌿 ตั้งค่าพืช · 🪴 จุดปลูก · ⚙️ ตั้งค่าฟาร์ม · 🌱 ต้นที่ปลูกอยู่
// ปุ่มวาง/แก้ในเกม (buildStop) = ปิดเมนูชั่วคราว (เซิร์ฟยืมจอ) กด Home = เสร็จ แล้วเปิดหน้าฟาร์มกลับมา
// ปุ่ม 👁 ลอง/ดู = เมนูหดเป็นแผงเล็กด้านขวา (ไม่ปิดเมนู ค่าที่กำลังแก้ไม่หาย) Esc / Home / ■ หยุด = กลับเมนูเต็ม
// =====================================================================
(() => {
  const SX = window.SX; if (!SX) return;
  const ID = "farm", BASE = "/Portkey_Farm/ui/";
  // v3.2.1 เลขเวอร์ชันจริงจาก ?v= ของไฟล์นี้ (เซิร์ฟใส่ให้) · เดิมเขียนตายตัว 3.0.1 = เกมอาจใช้หน้าแอดมินเก่าที่จำไว้
  const V = (() => { try { return new URL(document.currentScript.src, location.href).searchParams.get("v") || String(Date.now()); } catch { return String(Date.now()); } })();
  const esc = SX.esc;
  const $ = (id) => document.getElementById(id);
  let X = null;                 // ข้อมูลจากเซิร์ฟ { ext, perms, bagCats, menuKey, events }
  const exts = [];
  let tab = "", pending = false, cap = null;
  const subSel = {};
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const val = (id) => ($(id) ? $(id).value : "");
  const ok = (fn) => { try { return fn ? !!fn() : true; } catch { return false; } };
  const keyLabel = (k) => { k = String(k || ""); if (/^num(pad)?\d$/.test(k)) return "Num" + k.slice(-1); if (k === "mouse2") return "คลิกขวา"; return k.charAt(0).toUpperCase() + k.slice(1); };
  const fmtTime = (t) => { try { return new Date(t).toLocaleString("th-TH"); } catch { return t; } };
  const SProxy = {
    get ext() { return { farm: X && X.ext, bag: { categories: (X && X.bagCats) || [] } }; },
    get settings() { return { buildKeys: {} }; },
    get me() { return { perms: (X && X.perms) || {}, sid: 0, name: "", isTop: false, rank: "" }; },
    ranks: [], permList: [], extensions: [],
  };
  // คำสั่ง "farm.xxx" → หน้า farm · "bag.xxx" → หน้า bag (เช่น สแกนคลังรูปใหม่)
  function act(type, data) {
    type = String(type || "");
    if (cap) { cap.push({ type, data: data || {} }); return; }
    const m = /^([a-z]+)\.(.+)$/.exec(type);
    if (m && m[1] === "bag") return SX.act("bag", m[2], data || {});
    return SX.act(ID, m && m[1] === "farm" ? m[2] : type, data || {});
  }
  // เก็บคำสั่งที่ฟังก์ชัน onStop / onEnd จะส่ง (ไว้ให้เซิร์ฟเรียกแทนตอนเมนูปิดอยู่)
  function capture(fn) {
    if (typeof fn !== "function") return null;
    const got = []; cap = got;
    try { fn(); } catch { /* ไม่เป็นไร */ } finally { cap = null; }
    return got[0] || null;
  }

  // ---------------- กล่องยืนยัน (ไม่ใช้ window.confirm เพราะทำให้เกมค้าง) ----------------
  function confirmBox(text) {
    return new Promise((resolve) => {
      let m = $("pkf-modal");
      if (!m) {
        m = document.createElement("div"); m.id = "pkf-modal"; m.className = "pkf-modal";
        m.innerHTML = `<div class="pkf-mbox"><div id="pkf-mtext"></div><div class="pkf-mrow"><button class="btn" id="pkf-no">ยกเลิก</button><button class="btn bad" id="pkf-yes">ยืนยัน</button></div></div>`;
        document.body.appendChild(m);
      }
      $("pkf-mtext").textContent = text;
      m.classList.add("show");
      const done = (v) => { m.classList.remove("show"); resolve(v); };
      $("pkf-yes").onclick = () => done(true);
      $("pkf-no").onclick = () => done(false);
    });
  }

  // ---------------- 👁 ลอง/ดู: เมนูหดเป็นแผงเล็กด้านขวา (ไม่ปิดเมนู) ----------------
  let shrink = null;   // { opts, timer, end }
  function shrinkPanel() {
    let el = $("pkf-shrink");
    if (!el) { el = document.createElement("div"); el.id = "pkf-shrink"; document.body.appendChild(el); }
    const o = shrink.opts, left = shrink.end ? Math.max(0, Math.ceil((shrink.end - Date.now()) / 1000)) : 0;
    el.innerHTML = `<div class="t">${esc(o.title || "▶ กำลังลอง")}</div><div class="l">${esc(o.label || "")}</div><div class="i">${esc(o.info || "")}</div>
      <div class="k">${(o.lines || []).map((x) => (Array.isArray(x) ? x : ["", x])).map(([k, t]) => `<div>${k ? `<kbd>${esc(k)}</kbd> ` : ""}${esc(t)}</div>`).join("")}<div><kbd>Esc</kbd> / <kbd>${esc(keyLabel(X && X.menuKey) || "Home")}</kbd> หยุด กลับเมนู</div></div>
      ${left ? `<div class="i">อีก ${left} วินาที</div>` : ""}<div class="b"><button data-pkf-shrink="stop">■ หยุด</button></div>`;
  }
  function shrinkStart(opts) {
    shrinkEnd(false);
    const persistent = !!opts.persistent;
    const sec = persistent ? 0 : Math.max(1, Math.min(120, Number(opts.seconds) || 5));
    const me = shrink = { opts: { ...opts }, end: sec ? Date.now() + sec * 1000 : 0, timer: 0 };
    if (sec) me.timer = setInterval(() => { if (shrink !== me) return clearInterval(me.timer); if (Date.now() >= me.end) shrinkEnd(false); else shrinkPanel(); }, 250);
    const a = document.activeElement; if (a && a.blur) a.blur();
    document.documentElement.classList.add("pkf-shrunk");
    shrinkPanel();
  }
  function shrinkUpdate(o) { if (!shrink || !o) return; Object.assign(shrink.opts, o); shrinkPanel(); }
  // callStop = true: ผู้ใช้สั่งหยุดเอง (onStop) / false: หมดเวลาเอง (onEnd)
  function shrinkEnd(callStop) {
    if (!shrink) return;
    const s = shrink; shrink = null;
    clearInterval(s.timer);
    document.documentElement.classList.remove("pkf-shrunk");
    const el = $("pkf-shrink"); if (el) el.remove();
    try { if (callStop && s.opts.onStop) s.opts.onStop(); else if (!callStop && s.opts.onEnd) s.opts.onEnd(); } catch (e) { console.error(e); }
    render();
  }
  window.addEventListener("keydown", (e) => {
    if (!shrink) return;
    const mk = String((X && X.menuKey) || "home").toLowerCase();
    if (e.key === "Escape" || e.key === "Home" || String(e.key || "").toLowerCase() === mk || e.code === `Key${mk.toUpperCase()}`) { e.preventDefault(); e.stopImmediatePropagation(); shrinkEnd(true); }
  }, true);
  document.addEventListener("click", (e) => {
    const b = shrink && e.target.closest && e.target.closest("[data-pkf-shrink]");
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); shrinkEnd(true); }
  }, true);

  // ---------------- โหมดวาง/แก้ในเกม: ปิดเมนูชั่วคราว (เซิร์ฟยืมจอ) ----------------
  function miniPlay(opts) {
    opts = opts || {};
    const stop = capture(opts.onStop), end = capture(opts.onEnd);
    // วาง/แก้ของในเกม (buildStop) ต้องเดินและคลิกในเกมได้ = ปิดเมนู · อย่างอื่น (ดูตัวอย่าง/ลองท่า) = เมนูหด
    if (!(stop && /(^|\.)buildStop$/.test(stop.type))) return shrinkStart(opts);
    shrinkEnd(false);
    act("__mini", { stop, end, seconds: 0, title: String(opts.title || ""), label: String(opts.label || ""), info: String(opts.info || ""),
      lines: (opts.lines || []).map((x) => (Array.isArray(x) ? [String(x[0] || ""), String(x[1] || "")] : ["", String(x || "")])) });
  }

  // ---------------- แท็บ ----------------
  function allTabs() { return exts.flatMap((x) => (x.tabs || []).map((t) => ({ ...t, show: t.show || (() => true) }))); }
  const visibleSubs = (t) => (t.subs || []).filter((s) => ok(s.show));
  const tabVisible = (t) => (t.subs ? visibleSubs(t).length > 0 && ok(t.show) : ok(t.show));
  function pageHtml() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (!exts.length) return `<div class="empty">กำลังโหลดหน้าฟาร์ม…</div>`;
    const visible = allTabs().filter(tabVisible);
    if (!visible.length) return `<div class="empty">คุณไม่มีสิทธิ์ในหน้านี้</div>`;
    if (!visible.some((t) => t.id === tab)) tab = visible[0].id;
    const t = visible.find((x) => x.id === tab);
    let nav = "", body = "";
    try {
      if (!t.subs) body = t.render();
      else {
        const subs = visibleSubs(t);
        if (!subs.some((s) => s.id === subSel[t.id])) subSel[t.id] = subs[0].id;
        const cur = subs.find((s) => s.id === subSel[t.id]);
        nav = subs.map((s) => `<button data-sub="${esc(t.id)}:${esc(s.id)}" class="${s.id === cur.id ? "on" : ""}">${esc(s.label)}</button>`).join("");
        body = cur.render();
      }
    } catch (e) { body = `<div class="box">แสดงหน้านี้ไม่ได้: ${esc(e.message)}</div>`; console.error(e); }
    return `<div class="pkf"><div class="pkf-tabs">${nav}</div><div class="pkf-page" id="pkf-page">${body}</div></div>`;
  }
  // v3.4.1 หน้าวาดใหม่ทุกครั้งที่ข้อมูลเซิร์ฟอัปเดต: จำตำแหน่งเลื่อนของกล่องข้างใน (เช่น หน้าต่างเลือกรูป) + คำค้นหา ไม่ให้เด้งกลับขึ้นบน
  const selOf = (el) => el.tagName.toLowerCase() + (el.id ? "#" + CSS.escape(el.id) : "") + [...el.classList].map((k) => "." + CSS.escape(k)).join("");
  function innerState(c) {
    const sc = [];
    for (const el of c.querySelectorAll("*")) {
      if (!el.scrollTop && !el.scrollLeft) continue;
      const sel = selOf(el), all = c.querySelectorAll(sel);
      sc.push({ sel, i: Array.prototype.indexOf.call(all, el), top: el.scrollTop, left: el.scrollLeft });
    }
    const q = c.querySelector("#fp-imgq");
    return { sc, q: q ? q.value : "" };
  }
  function restoreInner(c, st) {
    const q = c.querySelector("#fp-imgq");
    if (q && st.q) { q.value = st.q; q.dispatchEvent(new Event("input", { bubbles: true })); }
    for (const x of st.sc) { const el = c.querySelectorAll(x.sel)[x.i]; if (el) { el.scrollTop = x.top; el.scrollLeft = x.left; } }
  }
  const afterRender = () => { for (const x of exts) { try { x.afterRender && x.afterRender(tab, subSel[tab] || ""); } catch { /* ไม่เป็นไร */ } } };
  function render() {
    if (!X || SX.S.page !== ID || shrink) { if (shrink) pending = true; return; }
    const c = $("content"); if (!c) return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && c.contains(a)) { pending = true; return; }
    pending = false;
    const scroll = c.scrollTop, key = tab + ":" + (subSel[tab] || "");
    const same = c.dataset.pkfKey === key, inner = same ? innerState(c) : null;
    c.innerHTML = pageHtml();
    c.scrollTop = same ? scroll : 0;
    c.dataset.pkfKey = key;
    if (inner) restoreInner(c, inner);
    afterRender();
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (pending && !shrink) render(); }, 0));
  // จำแท็บย่อยไว้ (เมนูถูกปิดตอนวางในเกม เปิดกลับมาแล้วอยู่หน้าเดิม)
  const MEM = "pkfarm.sub";
  try { const m = JSON.parse(localStorage.getItem(MEM) || "null"); if (m && m.tab) { tab = String(m.tab); subSel[tab] = String(m.sub || ""); } } catch { /* ไม่เป็นไร */ }
  const setSub = (t, s) => { tab = t; subSel[t] = s; try { localStorage.setItem(MEM, JSON.stringify({ tab: t, sub: s })); } catch { /* ไม่เป็นไร */ } render(); };

  window.PKAdmin = {
    version: "3.0.0", keyLabel, miniPlay, miniEnd() { shrinkEnd(false); }, miniUpdate: shrinkUpdate,
    get isMini() { return !!shrink; }, get S() { return SProxy; }, get tab() { return tab; }, get selSid() { return 0; },
    sub(t) { return subSel[t || tab] || ""; }, setSub,
    act, P, esc, $, val, render, fmtTime, toast: SX.toast, confirm: confirmBox,
    registerExt(def) { if (!def || !def.id || exts.some((x) => x.id === def.id)) return; exts.push(def); render(); },
  };
  // v3.0.1 ชื่อของฟาร์มเอง: หน้ากระเป๋าก็ตั้ง window.PKAdmin ทับได้
  window.PKFarmAdmin = window.PKAdmin;

  // ---------------- ปุ่ม / พิมพ์ ----------------
  async function onClick(e) {
    const b = e.target.closest("button, tr[data-pick]");
    if (!b) return;
    const d = b.dataset;
    for (const x of exts) { if (x.onClick) { try { if (await x.onClick(e, b, d)) return; } catch (err) { console.error(err); } } }
    if (d.sub) { const [t, s] = d.sub.split(":"); setSub(t, s); }
  }
  const inPage = (e) => !!(e.target && e.target.closest && e.target.closest("#content") && SX.S.page === ID);
  SX.registerPage(ID, {
    render() { setTimeout(afterRender, 0); return pageHtml(); },
    click(e) { if (!inPage(e)) return false; onClick(e); return true; },
    change(e) { if (!inPage(e)) return false; for (const x of exts) { try { x.onChange && x.onChange(e); } catch { /* ไม่เป็นไร */ } } return true; },
    input(e) { if (!inPage(e)) return false; for (const x of exts) { try { x.onInput && x.onInput(e); } catch { /* ไม่เป็นไร */ } } return true; },
    keydown(e) { if (!inPage(e)) return false; for (const x of exts) { try { x.onKeyDown && x.onKeyDown(e); } catch { /* ไม่เป็นไร */ } } return false; },
    data(d) {
      const first = !X;
      X = d || {};
      for (const x of exts) { try { x.onData && x.onData(SProxy); } catch { /* ไม่เป็นไร */ } }
      // เหตุการณ์ที่ค้างตอนเมนูปิดอยู่ (เช่น วางกระถางเสร็จ → เปิดจุดปลูกนั้น)
      for (const [name, data] of Array.isArray(X.events) ? X.events : []) for (const x of exts) { try { x.onEvent && x.onEvent(name, data); } catch { /* ไม่เป็นไร */ } }
      if (first) return true;
      render();
      return false;
    },
    event(name, data) {
      if (name === "farm.build" && shrink) shrinkUpdate({ info: data && data.info });
      for (const x of exts) { try { x.onEvent && x.onEvent(name, data); } catch { /* ไม่เป็นไร */ } }
    },
  });

  // ---------------- ช่องเลือก (dropdown) แบบวาดเอง (ยกมาจาก Portkey_Admin v1.5.1) ----------------
  // ในเกม รายการที่เด้งลงมาของ <select> เป็นพื้นขาว เปลี่ยนสีด้วย CSS ไม่ได้ เลยวาดรายการเอง · ตัวเลือกเกิน 12 อันมีช่องค้นหา
  let dd = null;
  function closeDD() { if (dd) { dd.box.remove(); dd = null; } }
  function openDD(sel) {
    closeDD();
    const r = sel.getBoundingClientRect();
    const box = document.createElement("div");
    box.className = "pkf-dd";
    const rows = [];
    let html = "";
    const opt = (o) => { rows.push(o); return `<div class="pkf-ddo ${o.selected ? "on" : ""} ${o.disabled ? "off" : ""}" data-i="${rows.length - 1}">${esc(o.textContent)}</div>`; };
    for (const ch of sel.children) {
      if (ch.tagName === "OPTGROUP") { html += `<div class="pkf-ddg">${esc(ch.label)}</div>`; for (const o of ch.children) html += opt(o); }
      else if (ch.tagName === "OPTION") html += opt(ch);
    }
    const search = rows.length > 12 || sel.dataset.search === "1";
    box.innerHTML = `${search ? `<input class="pkf-ddq" placeholder="🔍 พิมพ์เพื่อค้นหา" autocomplete="off">` : ""}<div class="pkf-ddl">${html}</div>`;
    document.body.appendChild(box);
    const w = Math.max(r.width, 200), H = window.innerHeight;
    const below = H - r.bottom - 8, above = r.top - 8, up = below < 220 && above > below;
    const maxH = Math.min(380, Math.max(140, up ? above : below));
    Object.assign(box.style, { left: `${Math.max(4, Math.min(r.left, window.innerWidth - w - 4))}px`, width: `${w}px`, maxHeight: `${maxH}px` });
    if (up) box.style.bottom = `${H - r.top + 2}px`; else box.style.top = `${r.bottom + 2}px`;
    dd = { box, sel, rows };
    const on = box.querySelector(".pkf-ddo.on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" });
    const q = box.querySelector(".pkf-ddq");
    if (q) {
      q.focus();
      q.addEventListener("input", () => {
        const t = q.value.trim().toLowerCase();
        box.querySelectorAll(".pkf-ddo").forEach((d) => { d.style.display = !t || d.textContent.toLowerCase().includes(t) ? "" : "none"; });
        box.querySelectorAll(".pkf-ddg").forEach((g) => { let n = g.nextElementSibling, any = false; while (n && n.classList.contains("pkf-ddo")) { if (n.style.display !== "none") any = true; n = n.nextElementSibling; } g.style.display = any ? "" : "none"; });
      });
      q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const f = [...box.querySelectorAll(".pkf-ddo:not(.off)")].find((d) => d.style.display !== "none"); if (f) pickDD(Number(f.dataset.i)); } });
    }
  }
  function pickDD(i) {
    if (!dd) return;
    const { sel, rows } = dd;
    const o = rows[i]; if (!o || o.disabled) return;
    closeDD();
    if (sel.value === o.value) return;
    sel.value = o.value;
    sel.dispatchEvent(new Event("input", { bubbles: true }));
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }
  document.addEventListener("mousedown", (e) => {
    const t = e.target;
    if (dd && !(t.closest && t.closest(".pkf-dd"))) closeDD();
    const sel = t.closest && t.closest("select");
    if (!sel || SX.S.page !== ID || !sel.closest("#content") || sel.disabled || sel.multiple || sel.size > 1) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    sel.focus();
    if (dd && dd.sel === sel) return closeDD();
    openDD(sel);
  }, true);
  document.addEventListener("click", (e) => { const o = e.target.closest && e.target.closest(".pkf-ddo"); if (o && dd) pickDD(Number(o.dataset.i)); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && dd) { e.stopImmediatePropagation(); e.preventDefault(); closeDD(); } }, true);
  window.addEventListener("resize", closeDD);
  document.addEventListener("scroll", (e) => { if (dd && !(e.target.closest && e.target.closest(".pkf-dd"))) closeDD(); }, true);

  // รูปโหลดไม่ได้ -> ใช้อีโมจิแทน
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("pic")) return;
    const dv = document.createElement("div"); dv.className = "icon"; dv.textContent = img.dataset.fb || "📦"; img.replaceWith(dv);
  }, true);
  // โหลดหน้าเดิมของฟาร์ม
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = BASE + "admin-ext.css?v=" + V; document.head.appendChild(l);
  const sc = document.createElement("script"); sc.src = BASE + "admin-ext.js?v=" + V; sc.onerror = () => SX.toast("โหลดหน้าฟาร์มไม่ได้ (admin-ext.js)", false); document.head.appendChild(sc);
})();
