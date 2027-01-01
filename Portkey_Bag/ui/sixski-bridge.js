// =====================================================================
// Portkey_Bag v1.4.0 (v2.0.0): ตัวเชื่อมหน้า 🎒 กระเป๋า เข้ากับเมนู ADMIN ของ sixski-admin (v1.9.1+)
// จำลอง window.PKAdmin (แบบเมนู F6 ของ Portkey_Admin เดิม) แล้วโหลด admin-ext.js ตัวเดิมเข้ามา
// แท็บ: 📦 ไอเท็ม · 📚 คลัง · 👥 ผู้เล่น (ดูกระเป๋า / เงิน / ไอเท็ม) · ⚙️ ตั้งค่า
// =====================================================================
(() => {
  const SX = window.SX; if (!SX) return;
  const ID = "bag", BASE = "/Portkey_Bag/ui/";
  const V = "2.34.0";   // v2.3.1 ใส่เลขเวอร์ชันท้ายไฟล์ กันหน้าเมนูในเกมใช้ไฟล์เก่าที่จำไว้
  const esc = SX.esc;
  const $ = (id) => document.getElementById(id);
  let X = null;                 // ข้อมูลจากเซิร์ฟ { ext, perms, me, players, buildKeys, menuKey }
  const exts = [];
  let tab = "", selSid = 0, pending = false;
  const subSel = {};
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const val = (id) => ($(id) ? $(id).value : "");
  const ok = (fn) => { try { return fn ? !!fn() : true; } catch { return false; } };
  const keyLabel = (k) => { k = String(k || ""); if (/^num(pad)?\d$/.test(k)) return "Num" + k.slice(-1); if (k === "mouse2") return "คลิกขวา"; return k.charAt(0).toUpperCase() + k.slice(1); };
  const fmtTime = (t) => { try { return new Date(t).toLocaleString("th-TH"); } catch { return t; } };
  const SProxy = {
    get ext() { return { bag: X && X.ext }; },
    get settings() { return { buildKeys: (X && X.buildKeys) || {} }; },
    get me() { return { perms: (X && X.perms) || {}, sid: X && X.me ? X.me.sid : 0, name: X && X.me ? X.me.name : "", isTop: false, rank: "" }; },
    ranks: [], permList: [], extensions: [],
  };

  // ---------------- กล่องยืนยัน (ไม่ใช้ window.confirm เพราะทำให้เกมค้าง) ----------------
  function confirmBox(text) {
    return new Promise((resolve) => {
      let m = $("pkb-modal");
      if (!m) {
        m = document.createElement("div"); m.id = "pkb-modal"; m.className = "pkb-modal";
        m.innerHTML = `<div class="pkb-mbox"><div id="pkb-mtext"></div><div class="pkb-mrow"><button class="btn" id="pkb-no">ยกเลิก</button><button class="btn d" id="pkb-yes">ยืนยัน</button></div></div>`;
        document.body.appendChild(m);
      }
      $("pkb-mtext").textContent = text;
      m.classList.add("show");
      const done = (v) => { m.classList.remove("show"); resolve(v); };
      $("pkb-yes").onclick = () => done(true);
      $("pkb-no").onclick = () => done(false);
    });
  }

  // ---------------- v2.0.0 ไล่ดูในจอเกม: เมนูหดเป็นแผงเล็กด้านขวา (ไม่ปิดเมนู) ----------------
  // ← → ↑ กดที่หน้านี้เลย · Esc / ปุ่มเมนู / ■ หยุด = หยุดแล้วกลับเมนูเต็ม
  let shrink = null;   // { opts }
  function shrinkPanel() {
    let el = $("pkb-shrink");
    if (!el) { el = document.createElement("div"); el.id = "pkb-shrink"; document.body.appendChild(el); }
    const o = shrink.opts;
    el.className = o.wide ? "wide" : "";
    let body = "";
    if (typeof o.body === "function") { try { body = `<div class="pb">${o.body()}</div>`; } catch (e) { console.error(e); } }   // v2.2.0 แผงตั้งค่าในตัว (ลองทั้งคำสั่ง)
    el.innerHTML = `<div class="t">${esc(o.title || "ไล่ดู")}</div><div class="l">${esc(o.label || "")}</div>${o.info ? `<div class="i">${esc(o.info)}</div>` : ""}${body}
      <div class="k">${(o.lines || []).map(([k, t]) => `<div><kbd>${esc(k)}</kbd> ${esc(t)}</div>`).join("")}<div><kbd>Esc</kbd> ${o.body ? "กลับเมนู" : "หยุด"}</div></div>
      <div class="b">${o.onEnd ? `<button data-pkb-shrink="prev">◀</button><button data-pkb-shrink="next">▶</button><button data-pkb-shrink="search">🔍</button>` : ""}<button data-pkb-shrink="stop">${esc(o.stopLabel || "■ หยุด")}</button></div>`;
  }
  function shrinkStart(opts) {
    if (shrink) { const o = shrink.opts; shrink = null; try { if (o.onEnd) o.onEnd(); } catch { /* ไม่เป็นไร */ } }
    const me = shrink = { opts: { title: "▶ กำลังลอง", ...opts } };
    // ลองท่า / ลองถือ: หมดเวลาแล้วกลับเมนูเต็มเอง (ค่าที่กำลังแก้ในหน้ายังอยู่ เพราะไม่ได้ปิดเมนู)
    if (!opts.persistent && !opts.onEnd) setTimeout(() => { if (shrink === me) shrinkEnd(false); }, Math.max(1, Math.min(60, Number(opts.seconds) || 5)) * 1000 + 200);
    document.documentElement.classList.add("pkb-shrunk");
    shrinkPanel();
  }
  function shrinkUpdate(o) { if (!shrink) return; Object.assign(shrink.opts, o || {}); shrinkPanel(); }
  function shrinkEnd(callStop) {
    if (!shrink) return;
    const o = shrink.opts; shrink = null;
    document.documentElement.classList.remove("pkb-shrunk");
    const el = $("pkb-shrink"); if (el) el.remove();
    try { if (callStop && o.onStop) o.onStop(); else if (o.onEnd) o.onEnd(); } catch (e) { console.error(e); }
    render();
  }
  const shrinkOp = (op) => { if (op === "stop") return shrinkEnd(true); for (const x of exts) { try { x.onEvent && x.onEvent("bag.browse", { op }); } catch { /* ไม่เป็นไร */ } } };
  window.addEventListener("keydown", (e) => {
    if (!shrink) return;
    if (window.SXdd && window.SXdd.isOpen()) return;   // รายการ dropdown เปิดอยู่: ให้มันจัดการปุ่มเอง
    const t = e.target, inPanel = t && t.closest && t.closest("#pkb-shrink");
    if (inPanel && /INPUT|TEXTAREA/.test(t.tagName) && t.type !== "range" && e.key !== "Escape") return;   // พิมพ์ในช่องของแผง
    // v2.4.0 ช่องเลือก/แถบเลื่อนในแผงที่ยังโฟกัสอยู่: ← → ยังเปลี่ยนชิ้น · ↑ ↓ ให้ช่องจัดการเอง
    if (inPanel && (t.tagName === "SELECT" || t.type === "range") && (e.key === "ArrowUp" || e.key === "ArrowDown")) return;
    if (inPanel && t.type === "range" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
    const op = { ArrowLeft: "prev", ArrowRight: "next", ArrowUp: "search", Escape: "stop" }[e.key]
      || (e.key === "Home" || (X && (String(X.menuKey || "").toLowerCase() === String(e.key || "").toLowerCase() || e.code === `Key${String(X.menuKey || "").toUpperCase()}`)) ? "stop" : "");
    // v2.20.0 ยืนยันข้อมูลตอนไล่ดู: 1 2 3 (ดูจากตำแหน่งปุ่ม แป้นไทยก็ใช้ได้)
    const mark = /^(Digit|Numpad)([123])$/.exec(e.code || "");
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === "Space") { if (!e.repeat) shrinkOp("auto"); } else if (op) shrinkOp(op); else if (mark && !e.repeat) shrinkOp(`mark${mark[2]}`);
  }, true);
  document.addEventListener("click", (e) => {
    const b = shrink && e.target.closest && e.target.closest("[data-pkb-shrink]");
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); shrinkOp(b.dataset.pkbShrink); }
  }, true);
  // v2.2.0 ช่อง / ปุ่มในแผง -> ส่งให้เจ้าของแผง (แผงอยู่นอก #content เลยไม่ผ่านตัวจัดการปกติของเมนู)
  for (const ev of ["click", "input", "change"]) {
    document.addEventListener(ev, (e) => {
      if (!shrink || typeof shrink.opts.onPanel !== "function") return;
      const t = e.target;
      if (!t || !t.closest || !t.closest("#pkb-shrink") || t.closest("[data-pkb-shrink]")) return;
      try { shrink.opts.onPanel(e); } catch (err) { console.error(err); }
    });
  }

  // ---------------- ย่อหน้าต่าง (วางร้าน / ลองท่า): ปิดเมนูชั่วคราว ----------------
  function miniPlay(opts) {
    opts = opts || {};
    // v2.0.0 ไล่ดูในจอเกม (v1.9.0) และ ▶ ลองท่า/ลองถือ: เมนูหด ไม่ปิด (ค่าที่แก้ค้างไว้ไม่หาย)
    // เหลือแค่ วางร้าน/ย้ายร้าน ที่ต้องปิดเมนูให้เดินในเกมได้
    if (typeof opts.onEnd === "function" || typeof opts.body === "function" || !opts.persistent) return shrinkStart(opts);
    const persistent = !!opts.persistent;
    SX.toast(persistent ? `${opts.title || "โหมดวาง"} · กด ${keyLabel(X && X.menuKey)} = ยกเลิก` : `▶ ${opts.label || "กำลังลอง"} · กด ${keyLabel(X && X.menuKey)} = หยุด`);
    SX.act(ID, "__mini", { seconds: persistent ? 0 : Math.max(1, Math.min(60, Number(opts.seconds) || 5)), stop: persistent ? "buildStop" : "previewStop" });
  }

  // ---------------- แท็บ ----------------
  function playersPage() {
    const list = (X && X.players) || [];
    if (!selSid && X && X.me) selSid = X.me.sid;
    const sel = list.find((p) => p.sid === selSid);
    const rows = list.map((p) => `<tr data-pick="${p.sid}" class="${p.sid === selSid ? "sel" : ""}"><td>[${p.sid}]</td><td>${esc(p.name)}${p.self ? ` <span class="muted">(คุณ)</span>` : ""}${SX.sub ? SX.sub(p.sub) : ""}</td></tr>`).join("");
    const panel = sel ? `<h3>[${sel.sid}] ${esc(sel.name)}${SX.sub ? SX.sub(sel.sub) : ""}</h3>${exts.map((x) => (x.playerPanel ? x.playerPanel({ ...sel, canManage: true }, { self: !!sel.self, can: (k) => P(k) }) : "")).join("")}` : `<span class="muted">เลือกผู้เล่นทางซ้าย</span>`;
    return `<div class="split"><div class="box"><table>${rows || `<tr><td class="muted">ไม่มีผู้เล่นออนไลน์</td></tr>`}</table></div><div class="box">${panel}</div></div>`;
  }
  function allTabs() {
    // v2.32.0 ส่วนขยายอื่นเพิ่มแท็บย่อยในแท็บของกระเป๋าได้: subs: { <แท็บ>: [{ id, label, show, render, before }] }
    const extTabs = exts.flatMap((x) => (x.tabs || []).map((t) => {
      const show = t.show || (() => true), more = t.subs ? exts.filter((y) => y !== x).flatMap((y) => (y.subs && y.subs[t.id]) || []) : [];
      if (!more.length) return { ...t, show };
      const subs = (t.subs || []).map((s) => ({ ...s, show: () => ok(show) && ok(s.show) }));
      for (const s of more) { const i = subs.findIndex((y) => y.id === s.before); if (i < 0) subs.push(s); else subs.splice(i, 0, s); }
      return { ...t, subs, show: () => true };
    }));
    const extSettings = exts.flatMap((x) => (x.subs && x.subs.settings) || []);
    const hasPanel = exts.some((x) => x.playerPanel);
    return [
      ...extTabs,
      { id: "players", label: "👥 ผู้เล่น", show: () => hasPanel && !(SX.sees && SX.sees("give")) && (P("viewBag") || P("money") || P("items")), render: playersPage },
      { id: "settings", label: "⚙️ ตั้งค่า", subs: extSettings, show: () => true },
    ];
  }
  const visibleSubs = (t) => (t.subs || []).filter((s) => ok(s.show));
  const tabVisible = (t) => (t.subs ? visibleSubs(t).length > 0 && ok(t.show) : ok(t.show));
  function renderTab(t) {
    if (!t.subs) return t.render();
    const subs = visibleSubs(t);
    if (!subs.some((s) => s.id === subSel[t.id])) subSel[t.id] = subs[0].id;
    const cur = subs.find((s) => s.id === subSel[t.id]);
    if (subs.length === 1) return `<div class="subpage">${cur.render()}</div>`;
    return `<div class="subwrap"><div class="side">${subs.map((s) => `<button data-sub="${esc(t.id)}:${esc(s.id)}" class="${s.id === cur.id ? "on" : ""}">${esc(s.label)}</button>`).join("")}</div>
      <div class="subpage">${cur.render()}</div></div>`;
  }
  function pageHtml() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (!exts.length) return `<div class="empty">กำลังโหลดหน้ากระเป๋า…</div>`;
    const visible = allTabs().filter(tabVisible);
    if (!visible.length) return `<div class="empty">คุณไม่มีสิทธิ์ในหน้านี้</div>`;
    if (!visible.some((t) => t.id === tab)) tab = visible[0].id;
    const t = visible.find((x) => x.id === tab);
    let body = "";
    try { body = renderTab(t); } catch (e) { body = `<div class="box">แสดงแท็บนี้ไม่ได้: ${esc(e.message)}</div>`; console.error(e); }
    return `<div class="tabs">${visible.map((x) => `<button data-tab="${esc(x.id)}" class="${x.id === tab ? "on" : ""}">${esc(x.label)}</button>`).join("")}</div><div class="pkb" id="pkb-page">${body}</div>`;
  }
  const afterRender = () => { for (const x of exts) { try { x.afterRender && x.afterRender(tab, subSel[tab] || ""); } catch { /* ไม่เป็นไร */ } } };
  function render() {
    if (!X || SX.S.page !== ID) return;
    const c = $("content"); if (!c) return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && c.contains(a)) { pending = true; return; }
    pending = false;
    const scroll = c.scrollTop, key = tab + ":" + (subSel[tab] || "");
    // v2.5.0 กล่องที่เลื่อนได้ในหน้า (เช่น รายการรูปจากเว็บ) จำตำแหน่งเลื่อนไว้ด้วย ไม่งั้นกด ☐ เลือก แล้วเด้งกลับบนสุด
    const inner = [];
    if (c.dataset.pkbKey === key) {
      const seen = {};
      for (const el of c.querySelectorAll("*")) {
        const id = el.id || el.className || el.tagName; seen[id] = (seen[id] || 0) + 1;
        if (el.scrollTop > 0) inner.push([id, seen[id], el.scrollTop]);
      }
    }
    c.innerHTML = pageHtml();
    c.scrollTop = c.dataset.pkbKey === key ? scroll : 0;
    if (inner.length) {
      const seen = {}, want = new Map(inner.map(([id, n, t]) => [id + "#" + n, t]));
      for (const el of c.querySelectorAll("*")) {
        const id = el.id || el.className || el.tagName; seen[id] = (seen[id] || 0) + 1;
        const t = want.get(id + "#" + seen[id]); if (t) el.scrollTop = t;
      }
    }
    c.dataset.pkbKey = key;
    afterRender();
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (pending) render(); }, 0));
  const setSub = (t, s) => { tab = t; subSel[t] = s; render(); };

  window.PKAdmin = {
    version: "2.2.0", keyLabel, miniPlay, miniEnd() { shrinkEnd(false); }, miniUpdate: shrinkUpdate,
    get isMini() { return !!shrink; }, get S() { return SProxy; }, get tab() { return tab; }, get selSid() { return selSid; },
    sub(t) { return subSel[t || tab] || ""; }, setSub,
    act: (type, data) => SX.act(ID, String(type).replace(/^bag\./, ""), data || {}),
    P, esc, $, val, render, fmtTime, toast: SX.toast, confirm: confirmBox,
    registerExt(def) { if (!def || !def.id || exts.some((x) => x.id === def.id)) return; exts.push(def); render(); },
  };
  // v2.3.1 ชื่อของกระเป๋าเอง: หน้าฟาร์มก็ตั้ง window.PKAdmin ทับได้ (โหลดทีหลัง = หน้ากระเป๋าว่าง)
  window.PKBagAdmin = window.PKAdmin;

  // ---------------- ปุ่ม / พิมพ์ ----------------
  async function onClick(e) {
    const b = e.target.closest("button, tr[data-pick]");
    if (!b) return;
    const d = b.dataset;
    for (const x of exts) { if (x.onClick) { try { if (await x.onClick(e, b, d)) return; } catch (err) { console.error(err); } } }
    if (d.tab) { tab = d.tab; render(); return; }
    if (d.sub) { const [t, s] = d.sub.split(":"); setSub(t, s); return; }
    if (d.pick) { selSid = Number(d.pick); for (const x of exts) { try { x.onPickPlayer && x.onPickPlayer(selSid); } catch { /* ไม่เป็นไร */ } } render(); }
  }
  const inPage = (e) => !!(e.target && e.target.closest && e.target.closest("#content") && SX.S.page === ID);
  SX.registerPage(ID, {
    also: ["effects"], draw: render,   // v2.32.0 หน้าจัดชุดของ Portkey_Effects อยู่ในหน้านี้
    render() { setTimeout(afterRender, 0); return pageHtml(); },
    click(e) { if (!inPage(e)) return false; onClick(e); return true; },
    change(e) { if (!inPage(e)) return false; for (const x of exts) { try { x.onChange && x.onChange(e); } catch { /* ไม่เป็นไร */ } } return true; },
    input(e) { if (!inPage(e)) return false; for (const x of exts) { try { x.onInput && x.onInput(e); } catch { /* ไม่เป็นไร */ } } return true; },
    keydown(e) { if (!inPage(e)) return false; for (const x of exts) { try { x.onKeyDown && x.onKeyDown(e); } catch { /* ไม่เป็นไร */ } } return false; },
    data(d) {
      const first = !X;
      X = d;
      for (const x of exts) { try { x.onData && x.onData(SProxy); } catch { /* ไม่เป็นไร */ } }
      if (first) return true;
      render();
      return false;
    },
    event(name, data) { for (const x of exts) { try { x.onEvent && x.onEvent(name, data); } catch { /* ไม่เป็นไร */ } } },
  });
  // รูปโหลดไม่ได้ -> ใช้อีโมจิแทน (แบบหน้าเดิม)
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("pic")) return;
    const dv = document.createElement("div"); dv.className = "icon"; dv.textContent = img.dataset.fb || "📦"; img.replaceWith(dv);
  }, true);
  // โหลดหน้าเดิมของกระเป๋า
  for (const css of ["admin-ext.css", "newplayer.css"]) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = BASE + css + "?v=" + V; document.head.appendChild(l); }
  // v2.33.0 newplayer.js (หน้าต่างเลือกของ) ต้องมาก่อน admin-ext.js · async = false = โหลดตามลำดับ
  for (const f of ["newplayer.js", "admin-ext.js"]) { const sc = document.createElement("script"); sc.async = false; sc.src = BASE + f + "?v=" + V; sc.onerror = () => SX.toast(`โหลดหน้ากระเป๋าไม่ได้ (${f})`, false); document.head.appendChild(sc); }
})();
