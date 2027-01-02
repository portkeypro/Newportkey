// =====================================================================
// sixski-hud v3.20.0: หน้า "ฟอนต์" ในเมนูแอดมิน · เลือกฟอนต์และความหนาของทั้งเซิร์ฟ
// =====================================================================
(() => {
  const ID = "font", SX = window.SX; if (!SX) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const same = (a, b) => a.id === b.id && a.head === b.head && a.text === b.text;
  const base = (document.currentScript && document.currentScript.src || "").replace(/admin-font\.js.*$/, "") || "/sixski-hud/ui/";
  let X = null, D = null, trying = false;
  // ไฟล์ฟอนต์ทั้ง 6 แบบ โหลดตอนเปิดหน้านี้เท่านั้น
  const libOf = (id) => document.getElementById(`sxf-${id}`);
  function need() {
    for (const f of X.fonts) { if (libOf(f.id)) continue; const l = document.createElement("link"); l.rel = "stylesheet"; l.id = `sxf-${f.id}`; l.href = `${base}font/lib/${f.id}.css`; document.head.appendChild(l); }
  }
  // ลองดูเฉพาะจอฉัน: ทับ @font-face ของเมนูนี้ ไม่บันทึก
  function tryOff() { const s = document.getElementById("sxf-try"); if (s) s.remove(); trying = false; }
  function tryOn() {
    const l = libOf(D.id); let rules; try { rules = [...l.sheet.cssRules]; } catch { return false; }
    const pick = (w, range) => rules.filter((r) => String(r.style.getPropertyValue("font-weight")) === String(w)).map((r) => `@font-face{font-family:Portkey;font-style:normal;font-weight:${range};font-display:block;src:${r.style.getPropertyValue("src")};unicode-range:${r.style.getPropertyValue("unicode-range")}}`).join("");
    tryOff(); const s = document.createElement("style"); s.id = "sxf-try"; s.textContent = pick(D.text, "100 500") + pick(D.head, "600 900"); document.head.appendChild(s); trying = true; return true;
  }
  const btns = (k, list) => `<span class="sxf-b">${list.map(([v, t]) => `<button data-sxf-w="${k}:${v}" class="${D[k] === v ? "on" : ""}">${t}</button>`).join("")}</span>`;
  const row = (t, sub, right) => `<div class="sxf-r"><span>${t}${sub ? `<small>${sub}</small>` : ""}</span>${right}</div>`;
  function card(f) {
    const ff = (w) => `style="font-family:'pkf-${f.id}', serif !important;font-weight:${w} !important"`;
    return `<button class="sxf-c${D.id === f.id ? " on" : ""}" data-sxf-id="${f.id}"><b ${ff(D.head)}>ร้านไม้กายสิทธิ์</b><i ${ff(D.text)}>ราคา 1,250 · Hogwarts</i><small>${esc(f.name)}${X.cur.id === f.id ? " · ใช้อยู่" : ""}</small></button>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    need(); const dirty = !same(D, X.cur);
    return `<div class="sxf">${X.err ? `<div class="sxf-n">บันทึกไฟล์ไม่ได้: ${esc(X.err)}</div>` : X.wait ? `<div class="sxf-n">บันทึกแล้ว รอ restart sixski-hud แล้วออกเกมเข้าใหม่</div>` : ""}
      <h5>ฟอนต์ของทั้งเซิร์ฟ</h5><div class="sxf-g">${X.fonts.map(card).join("")}</div>
      <h5>ความหนา</h5>${row("หัวข้อและปุ่ม", "", btns("head", [[600, "กึ่งหนา"], [700, "หนา"]]))}${row("ข้อความทั่วไป", "", btns("text", [[400, "ธรรมดา"], [600, "กึ่งหนา"]]))}
      ${row("ใช้ทั้งเซิร์ฟ", "มีผลหลัง restart sixski-hud แล้วออกเกมเข้าใหม่", `<span class="sxf-b"><button data-sxf-try="1" class="${trying ? "on" : ""}">${trying ? "เลิกลอง" : "ลองดูในเมนูนี้"}</button><button data-sxf-save="1" class="p" ${dirty ? "" : "disabled"}>บันทึก</button></span>`)}</div>`;
  }
  function click(e) {
    const b = e.target.closest("[data-sxf-id],[data-sxf-w],[data-sxf-try],[data-sxf-save]"); if (!b || !D) return false;
    const d = b.dataset;
    if (d.sxfSave) { SX.act(ID, "save", D); return true; }
    if (d.sxfTry) { if (trying) tryOff(); else tryOn(); }
    else { if (d.sxfId) D.id = d.sxfId; else { const [k, v] = d.sxfW.split(":"); D[k] = Number(v); } if (trying) tryOn(); }
    SX.renderAll(); return true;
  }
  SX.registerPage(ID, { render, click, data(d) { const edited = X && D && !same(D, X.cur) && !same(D, d.cur); X = d; if (!edited) D = { ...d.cur }; return true; } });
})();
