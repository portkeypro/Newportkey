// =====================================================================
// Portkey_Effects v2.1.0: ตัวเชื่อมหน้า 🎬 ชุดเอฟเฟกต์ เข้ากับเมนู ADMIN ของ sixski-admin (ปุ่ม Home)
// จำลอง window.PKAdmin (แบบเมนู F6 ของ Portkey_Admin เดิม) แล้วโหลด admin-ext.js เข้ามา (แบบเดียวกับหน้า 🌱 ฟาร์ม)
// ▶ ลองกับตัวเอง = เมนูหดเป็นแผงเล็กด้านขวา (ไม่ปิดเมนู) · 🎛️ ตั้งค่าชุดในเกม = ปิดเมนูชั่วคราว (ใช้เมาส์ในเกม)
// ช่องเลือก (dropdown) ใช้ของ sixski-admin (dd.js)
// =====================================================================
(() => {
  const SX = window.SX; if (!SX) return;
  const ID = "effects", BASE = "/Portkey_Effects/ui/", V = "2.1.0";
  const esc = SX.esc;
  const $ = (id) => document.getElementById(id);
  let X = null;                 // ข้อมูลจากเซิร์ฟ { ext, perms, menuKey, events }
  const exts = [];
  let tab = "", pending = false, cap = null;
  const subSel = {};
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const val = (id) => ($(id) ? $(id).value : "");
  const ok = (fn) => { try { return fn ? !!fn() : true; } catch { return false; } };
  const keyLabel = (k) => { k = String(k || ""); if (/^num(pad)?\d$/.test(k)) return "Num" + k.slice(-1); if (k === "mouse2") return "คลิกขวา"; return k.charAt(0).toUpperCase() + k.slice(1); };
  const fmtTime = (t) => { try { return new Date(t).toLocaleString("th-TH"); } catch { return t; } };
  const SProxy = {
    get ext() { return { fxlib: X && X.ext }; },
    get settings() { return { buildKeys: {} }; },
    get me() { return { perms: (X && X.perms) || {}, sid: 0, name: "", isTop: false, rank: "" }; },
    ranks: [], permList: [], extensions: [],
  };
  // คำสั่ง "fxlib.xxx" → หน้านี้
  function act(type, data) {
    type = String(type || "").replace(/^fxlib\./, "");
    if (cap) { cap.push({ type, data: data || {} }); return; }
    return SX.act(ID, type, data || {});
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
    // 🎛️ ตั้งค่าชุดในเกม (editStop) ต้องใช้เมาส์ในเกม = ปิดเมนู · อย่างอื่น (▶ ลอง) = เมนูหด
    if (!(stop && /(^|\.)editStop$/.test(stop.type))) return shrinkStart(opts);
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
    if (!exts.length) return `<div class="empty">กำลังโหลดหน้าชุดเอฟเฟกต์…</div>`;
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
    return `<div class="pkf pke"><div class="pkf-tabs">${nav}</div><div class="pkf-page" id="pkf-page">${body}</div></div>`;
  }
  const afterRender = () => { for (const x of exts) { try { x.afterRender && x.afterRender(tab, subSel[tab] || ""); } catch { /* ไม่เป็นไร */ } } };
  function render() {
    if (!X || SX.S.page !== ID || shrink) { if (shrink) pending = true; return; }
    const c = $("content"); if (!c) return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && c.contains(a)) { pending = true; return; }
    pending = false;
    const scroll = c.scrollTop, key = tab + ":" + (subSel[tab] || "");
    c.innerHTML = pageHtml();
    c.scrollTop = c.dataset.pkfKey === key ? scroll : 0;
    c.dataset.pkfKey = key;
    afterRender();
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (pending && !shrink) render(); }, 0));
  // จำแท็บย่อยไว้ (เมนูถูกปิดตอนวางในเกม เปิดกลับมาแล้วอยู่หน้าเดิม)
  const MEM = "pkfx.sub";
  try { const m = JSON.parse(localStorage.getItem(MEM) || "null"); if (m && m.tab) { tab = String(m.tab); subSel[tab] = String(m.sub || ""); } } catch { /* ไม่เป็นไร */ }
  const setSub = (t, s) => { tab = t; subSel[t] = s; try { localStorage.setItem(MEM, JSON.stringify({ tab: t, sub: s })); } catch { /* ไม่เป็นไร */ } render(); };

  window.PKAdmin = {
    version: V, keyLabel, miniPlay, miniEnd() { shrinkEnd(false); }, miniUpdate: shrinkUpdate,
    get isMini() { return !!shrink; }, get S() { return SProxy; }, get tab() { return tab; }, get selSid() { return 0; },
    sub(t) { return subSel[t || tab] || ""; }, setSub,
    act, P, esc, $, val, render, fmtTime, toast: SX.toast, confirm: confirmBox,
    registerExt(def) { if (!def || !def.id || exts.some((x) => x.id === def.id)) return; exts.push(def); render(); },
  };
  // ชื่อของหน้านี้เอง: หน้ากระเป๋า/ฟาร์มก็ตั้ง window.PKAdmin ทับได้ (admin-ext.js ใช้ PKFxAdmin ก่อน)
  window.PKFxAdmin = window.PKAdmin;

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
      for (const x of exts) { try { x.onEvent && x.onEvent(name, data); } catch { /* ไม่เป็นไร */ } }
    },
  });

  // รูปโหลดไม่ได้ -> ใช้อีโมจิแทน
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("pic")) return;
    const dv = document.createElement("div"); dv.className = "icon"; dv.textContent = img.dataset.fb || "📦"; img.replaceWith(dv);
  }, true);
  // โหลดหน้าชุดเอฟเฟกต์
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = BASE + "admin-ext.css?v=" + V; document.head.appendChild(l);
  const sc = document.createElement("script"); sc.src = BASE + "admin-ext.js?v=" + V; sc.onerror = () => SX.toast("โหลดหน้าชุดเอฟเฟกต์ไม่ได้ (admin-ext.js)", false); document.head.appendChild(sc);
})();
