// SIXSKI_Admin v1.9.13 — dropdown วาดเอง (v1.11.12 ไม่ปิดตอนหน้าวาดใหม่)
// v1.9.15 data-live="ชื่อ" บน <select>: กด ↑ ↓ ในรายการ = เลือกทันที (รายการยังเปิด) ใช้กับแผงไล่ดูท่า/ของ
// หน้าจอในเกมวาดรายการที่เด้งลงของ <select> แบบมาตรฐานไม่ได้ (กดแล้วไม่มีอะไรขึ้น)
// ไฟล์นี้ดักการกดที่ <select> ทุกช่องในเมนู ADMIN (รวมหน้าเสริมจาก resource อื่น) แล้ววาดรายการเอง
// <select> ตัวจริงยังอยู่ที่เดิม: เลือกแล้วตั้งค่า value + ยิง input/change ให้โค้ดเดิมทำงานเหมือนผู้ใช้เลือกเอง
(function () {
  const SEARCH_MIN = 9; // รายการตั้งแต่เท่านี้ขึ้นไปมีช่องค้นหา
  let cur = null; // { sel, box, list, search, items, hi }

  const zoomOf = () => {
    const a = document.getElementById("app");
    if (!a) return 1;
    const m = /scale\(([\d.]+)\)/.exec(a.style.transform || "");
    return m ? Number(m[1]) || 1 : 1;
  };
  const viewOnly = () => { try { return !!(window.SX && window.SX.S && window.SX.S.viewAs); } catch { return false; } };

  function close() {
    if (!cur) return;
    cur.box.remove();
    cur.sel.classList.remove("dd-open");
    cur = null;
  }

  function pick(opt) {
    const sel = cur && cur.sel;
    close();
    if (!sel || !opt || opt.disabled) return;
    if (sel.value === opt.value) return;
    sel.value = opt.value;
    sel.dispatchEvent(new Event("input", { bubbles: true }));
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function draw() {
    const q = cur.search ? cur.search.value.trim().toLowerCase() : "";
    cur.items = [];
    cur.list.innerHTML = "";
    let group = null;
    for (const o of Array.from(cur.sel.options)) {
      if (o.hidden) continue;
      const text = o.textContent || "";
      if (q && !text.toLowerCase().includes(q) && !String(o.value).toLowerCase().includes(q)) continue;
      const g = o.parentElement && o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : null;
      if (g && g !== group) { const h = document.createElement("div"); h.className = "dd-group"; h.textContent = g; cur.list.appendChild(h); }
      group = g;
      const d = document.createElement("div");
      d.className = "dd-item" + (o.selected ? " on" : "") + (o.disabled ? " off" : "");
      d.textContent = text;
      d._opt = o;
      cur.list.appendChild(d);
      cur.items.push(d);
    }
    if (!cur.items.length) { const e = document.createElement("div"); e.className = "dd-empty"; e.textContent = "ไม่พบ"; cur.list.appendChild(e); }
    const on = cur.items.findIndex((d) => d._opt.selected);
    setHi(on >= 0 && !q ? on : cur.items.findIndex((d) => !d._opt.disabled));
  }

  function setHi(i) {
    if (!cur) return;
    cur.items.forEach((d) => d.classList.remove("hi"));
    cur.hi = i;
    const d = cur.items[i];
    if (d) { d.classList.add("hi"); const l = cur.list; if (d.offsetTop < l.scrollTop) l.scrollTop = d.offsetTop; else if (d.offsetTop + d.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = d.offsetTop + d.offsetHeight - l.clientHeight; }
  }
  function move(step) {
    if (!cur || !cur.items.length) return;
    let i = cur.hi;
    for (let n = 0; n < cur.items.length; n++) {
      i = Math.max(0, Math.min(cur.items.length - 1, (i < 0 ? 0 : i) + step));
      if (!cur.items[i]._opt.disabled) break;
    }
    setHi(i);
    if (cur.sel.dataset.live) livePick(cur.items[i]);
  }
  // v1.9.15 เลือกสดตอนกดลูกศร: ตั้งค่า + ยิง change แต่ไม่ปิดรายการ
  // เจ้าของช่องมักวาดช่องใหม่หลัง change -> ผูกรายการกับช่องใหม่ที่มี data-live เดียวกัน
  function livePick(d) {
    if (!cur || !d || d._opt.disabled) return;
    const key = cur.sel.dataset.live, v = d._opt.value;
    if (cur.sel.value === v) return;
    cur.sel.value = v;
    cur.sel.dispatchEvent(new Event("input", { bubbles: true }));
    cur.sel.dispatchEvent(new Event("change", { bubbles: true }));
    rebind(key);
    if (cur) cur.items.forEach((x) => x.classList.toggle("on", x === d));
  }
  // v1.11.12 หน้าวาดใหม่ระหว่างเปิดรายการ (เช่น มีข้อมูลใหม่เข้ามาตอนพิมพ์ค้นหา) = ผูกกับช่องใหม่ที่เป็นช่องเดียวกัน ไม่ปิดรายการ
  // ชื่อช่อง: id ถ้ามี · ไม่มี id ใช้ data-* + name + ลำดับในหน้า
  // v1.12.1 เดิม sigOf เรียกตัวเองกับทุกช่องก่อนหน้า (ซ้อนกันเป็นทวีคูณ) ช่องเลือกมาก = เปิดรายการค้างหลายวินาที
  // แยกชื่อพื้นฐาน (ไม่นับลำดับ) ออกมา แล้วนับลำดับรอบเดียว
  function baseSig(sel) {
    const a = Object.keys(sel.dataset || {}).filter((k) => k !== "live").sort().map((k) => `${k}=${sel.dataset[k]}`);
    if (sel.name) a.push(`name=${sel.name}`);
    return a.join("|");
  }
  function sigOf(sel) {
    if (sel.id) return "#" + sel.id;
    const sig = baseSig(sel);
    if (!sig) return "";
    let n = 0;
    for (const x of document.querySelectorAll("select")) { if (x === sel) break; if (!x.id && baseSig(x) === sig) n++; }
    return `${sig}@${n}`;
  }
  function findSig(sig) {
    if (!sig) return null;
    if (sig.startsWith("#")) { const n = document.getElementById(sig.slice(1)); return n && n.tagName === "SELECT" ? n : null; }
    const at = sig.lastIndexOf("@"), base = sig.slice(0, at), want = Number(sig.slice(at + 1));
    let n = 0;
    for (const x of document.querySelectorAll("select")) { if (x.id || baseSig(x) !== base) continue; if (n === want) return x; n++; }
    return null;
  }
  function rebind(key) {
    if (!cur) return false;
    if (document.body.contains(cur.sel)) return true;
    const n = (key && Array.from(document.querySelectorAll("select[data-live]")).find((x) => x.dataset.live === key)) || findSig(cur.sig);
    if (!n || n.disabled) return false;
    cur.sel = n; n.classList.add("dd-open");
    for (const it of cur.items) { const o = Array.from(n.options).find((x) => x.value === it._opt.value); if (o) it._opt = o; }
    return true;
  }

  function open(sel) {
    close();
    const z = zoomOf();
    const r = sel.getBoundingClientRect();
    const box = document.createElement("div");
    box.className = "dd-box";
    let search = null;
    if (sel.options.length >= SEARCH_MIN) {
      search = document.createElement("input");
      search.className = "dd-search"; search.placeholder = "🔍 ค้นหา…"; search.dataset.keep = "no";
      box.appendChild(search);
    }
    const list = document.createElement("div");
    list.className = "dd-list";
    box.appendChild(list);
    document.body.appendChild(box);
    cur = { sel, box, list, search, items: [], hi: -1, sig: sigOf(sel) };
    sel.classList.add("dd-open");
    draw();
    // วาง: ใต้ช่อง ถ้าที่ไม่พอให้ขึ้นข้างบน (คิดซูมของหน้าต่าง)
    box.style.transformOrigin = "top left";
    box.style.transform = z !== 1 ? `scale(${z})` : "";
    box.style.minWidth = `${r.width / z}px`;
    box.style.left = `${Math.max(4, Math.min(r.left, innerWidth - box.offsetWidth * z - 4))}px`;
    const h = box.offsetHeight * z, below = innerHeight - r.bottom - 6, above = r.top - 6;
    box.style.top = h <= below || below >= above ? `${r.bottom + 2}px` : `${Math.max(4, r.top - 2 - h)}px`;
    if (h > Math.max(below, above)) list.style.maxHeight = `${Math.max(80, (Math.max(below, above) / z) - (search ? 44 : 10))}px`;
    if (search) {
      search.addEventListener("input", draw);
      search.focus(); setTimeout(() => { if (cur && cur.search === search) search.focus(); }, 0);
    }
  }

  // กดที่ select: ห้ามแบบเดิม แล้วเปิดของเรา
  document.addEventListener("mousedown", (e) => {
    if (cur && cur.box.contains(e.target)) {
      e.preventDefault(); // ไม่ให้ช่องค้นหาเสียโฟกัสตอนคลิกรายการ
      const d = e.target.closest(".dd-item");
      if (d && e.button === 0 && !d._opt.disabled) pick(d._opt);
      return;
    }
    const sel = e.target && e.target.closest && e.target.closest("select");
    if (!sel || sel.multiple || e.button !== 0) { close(); return; }
    e.preventDefault();
    if (sel.disabled) return;
    if (viewOnly() && document.getElementById("content") && document.getElementById("content").contains(sel)) return;
    if (cur && cur.sel === sel) { close(); return; }
    try { sel.focus({ preventScroll: true }); } catch { /* ไม่เป็นไร */ }
    open(sel);
  }, true);

  // ปุ่มบนคีย์บอร์ด ตอนรายการเปิดอยู่
  document.addEventListener("keydown", (e) => {
    if (!cur) {
      // เปิดด้วยคีย์บอร์ดจาก select ที่โฟกัสอยู่
      const sel = document.activeElement;
      if (sel && sel.tagName === "SELECT" && !sel.disabled && !sel.multiple && (e.key === "Enter" || e.key === " " || (e.altKey && e.key === "ArrowDown"))) { e.preventDefault(); e.stopImmediatePropagation(); open(sel); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); const s = cur.sel; close(); try { s.focus(); } catch { /* */ } return; }
    if (e.key === "ArrowDown") { e.preventDefault(); e.stopImmediatePropagation(); move(1); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); e.stopImmediatePropagation(); move(-1); return; }
    if (e.key === "Enter") { e.preventDefault(); e.stopImmediatePropagation(); const d = cur.items[cur.hi]; if (d) pick(d._opt); else close(); return; }
    if (e.key === "Tab") close();
  }, true);

  // เลื่อน/ย่อ/วาดใหม่ -> ปิด
  // v1.11.12 วาดหน้าใหม่ (ระบบคืนตำแหน่งเลื่อนให้) ไม่นับเป็นการเลื่อน
  let redrawAt = 0;
  const content = document.getElementById("content");
  if (content) new MutationObserver(() => { redrawAt = Date.now(); if (cur && !document.body.contains(cur.sel)) rebind(cur.sel.dataset.live); }).observe(content, { childList: true, subtree: true });
  document.addEventListener("scroll", (e) => { if (cur && !cur.box.contains(e.target) && Date.now() - redrawAt > 250) close(); }, true);
  window.addEventListener("resize", close);
  window.addEventListener("blur", close);
  setInterval(() => { if (cur && !document.body.contains(cur.sel) && !rebind(cur.sel.dataset.live)) close(); }, 300);

  window.SXdd = { close, isOpen: () => !!cur };
})();
