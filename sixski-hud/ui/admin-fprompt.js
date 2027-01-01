// =====================================================================
// sixski-hud v3.12.0: หน้า "ป้าย F" ในเมนูแอดมิน
// ค่ากลาง (หน้าตา + ปุ่ม ชื่อป้าย ความสูง ระยะ) · แต่ละระบบตั้งทับได้ 4 อย่าง (ช่องว่าง = ใช้ค่ากลาง)
// =====================================================================
(() => {
  const ID = "fprompt", SX = window.SX; if (!SX) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const act = (t, d) => SX.act(ID, t, d);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const HUES = ["#f5d27a", "#f3d58e", "#4ade80", "#2fa856", "#5fd4e8", "#93c5fd", "#c4b5fd", "#f9a8d4", "#fca5a5", "#ffffff"];
  const FIELDS = [["key", "ปุ่ม", "text", 8], ["text", "ชื่อป้าย ({ชื่อ} = ชื่อจุด)", "text", 40], ["zCm", "ความสูง (ซม.)", "number", 0], ["rangeM", "ระยะที่เห็น (ม.)", "number", 0]];
  let X = null, dd = null, sys = {}, q = "";
  const keyTxt = (k) => { const s = String(k || "f"); return s.length === 1 ? s.toUpperCase() : s.replace(/^key/i, "").toUpperCase(); };
  const dirtyDef = () => X && dd && JSON.stringify({ look: dd.look, def: dd.def }) !== JSON.stringify({ look: X.look, def: X.def });
  const dirtySys = (id) => { const r = X && X.list.find((x) => x.id === id); return !!(r && sys[id] && JSON.stringify(sys[id]) !== JSON.stringify(r.own || {})); };
  const imgUrl = (v) => (typeof window.PKBagImg === "function" ? window.PKBagImg(v) : `/Portkey_Bag/ui/${String(v).split("/").map(encodeURIComponent).join("/")}`);

  // ตัวอย่างป้าย: หน้าตาเดียวกับในเกม (แบบย่อ)
  function preview(look, key, text, hold, nm = "แมนเดรก") {
    const L = look || {}, col = L.hex || "#f5d27a", rs = Number(L.ringSz) || 1, rw = [1.5, 2.5, 4][(Number(L.ringW) || 2) - 1] || 2.5;
    const bg = L.bg === "image" && L.bgImage ? ` style="background-image:url('${esc(imgUrl(L.bgImage))}')"` : "";
    const k = `<span class="fk" style="border-color:${esc(col)}">${esc(keyTxt(key))}</span>`;
    const ring = L.style !== "bar" && hold ? `<span class="fr" style="--hc:${esc(col)};--rs:${rs};--rw:${rw}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" class="bg"/><circle cx="18" cy="18" r="16" class="fg" pathLength="100" style="stroke-dasharray:60 100"/></svg>${k}</span>` : k;
    const bar = L.style === "bar" && hold ? `<div class="fb"><i style="width:60%;background:${esc(col)}"></i></div>` : "";
    return `<div class="fpv fb-${esc(L.bg || "game")}"${bg} style="transform:scale(${Number(L.scale) || 1})"><span class="fpr">${ring}<span class="fl">${esc(String(text || "").replace(/\{ชื่อ\}/g, nm) || "กด")}</span></span>${bar}</div>`;
  }
  const pill = (on, attr, t) => `<button class="fp-p${on ? " on" : ""}" ${attr}>${t}</button>`;
  function defCard() {
    const L = dd.look, D = dd.def;
    return `<div class="fp-card"><div class="fp-h">🅵 ค่ากลาง <small>ใช้กับทุกระบบ · ระบบไหนไม่ได้ตั้งเองจะใช้ค่านี้</small></div>
      <div class="fp-g">
        <div class="fp-col">
          <div class="fp-st">🎨 หน้าตา (ทุกระบบใช้เหมือนกัน)</div>
          <div class="fp-kv"><span>สไตล์ตอนกดค้าง</span><div>${pill(L.style !== "bar", 'data-fpx-look="style:ring"', "⭕ วงรอบปุ่ม")}${pill(L.style === "bar", 'data-fpx-look="style:bar"', "▬ แถบใต้ข้อความ")}</div></div>
          ${L.style !== "bar" ? `<div class="fp-kv"><span>ขนาดวง</span><div><input type="number" min="0.6" max="2" step="0.1" class="fp-in" data-fpx-lookn="ringSz" value="${esc(L.ringSz)}"> เท่า</div></div>
          <div class="fp-kv"><span>ความหนาวง</span><div>${[[1, "บาง"], [2, "กลาง"], [3, "หนา"]].map(([v, t]) => pill(Number(L.ringW) === v, `data-fpx-look="ringW:${v}"`, t)).join("")}</div></div>` : ""}
          <div class="fp-kv"><span>สี</span><div class="fp-hues">${HUES.map((c) => `<button class="${L.hex === c ? "on" : ""}" style="background:${c}" data-fpx-look="hex:${c}" title="${c}"></button>`).join("")}<input class="fp-in" style="width:86px;font-family:monospace" data-fpx-hex="1" value="${esc(L.hex)}"></div></div>
          <div class="fp-kv"><span>พื้นหลัง</span><div>${[["game", "แบบในเกม"], ["gold", "กรอบทอง"], ["image", "รูปของฉัน"]].map(([v, t]) => pill(L.bg === v, `data-fpx-look="bg:${v}"`, t)).join("")}</div></div>
          ${L.bg === "image" ? `<div class="fp-kv"><span>รูปพื้นหลัง</span><div><input class="fp-in" style="width:100%" data-fpx-img="1" value="${esc(L.bgImage)}" placeholder="พาธรูปในคลังของกระเป๋า เช่น shipped/xxx.webp"></div></div>` : ""}
          <div class="fp-kv"><span>ขนาดป้าย</span><div><input type="number" min="0.5" max="3" step="0.05" class="fp-in" data-fpx-lookn="scale" value="${esc(L.scale)}"> เท่า</div></div>
          <div class="fp-st">⌨️ ค่าเริ่มต้นของทุกระบบ</div>
          <div class="fp-kv"><span>ปุ่ม</span><div><input class="fp-in" style="width:70px" data-fpx-def="key" value="${esc(keyTxt(D.key))}" maxlength="12">${warn(D.key)}</div></div>
          <div class="fp-kv"><span>ชื่อป้าย</span><div><input class="fp-in" style="width:100%" data-fpx-def="text" value="${esc(D.text)}" maxlength="40" placeholder="ว่าง = ใช้คำของแต่ละระบบ"></div></div>
          <div class="fp-kv"><span>ความสูง</span><div><input type="number" min="-200" max="1000" step="5" class="fp-in" data-fpx-def="zCm" value="${esc(D.zCm)}"> ซม. เหนือของ</div></div>
          <div class="fp-kv"><span>ระยะที่เห็น</span><div><input type="number" min="0.5" max="30" step="0.5" class="fp-in" data-fpx-def="rangeM" value="${esc(D.rangeM)}"> ม. (ยืนใกล้กว่านี้ถึงขึ้นป้ายและกดได้)</div></div>
        </div>
        <div class="fp-col fp-pvbox"><div class="fp-st">👁 ตัวอย่าง</div>
          <div class="fp-pvs">${preview(L, D.key, D.text || "ปลูก", false)}${preview(L, D.key, "เก็บ {ชื่อ}", true)}</div>
          <div class="fp-mut">ตัวอย่างโดยประมาณ · ของจริงดูในเกม</div></div>
      </div>
      <div class="fp-foot"><span class="fp-mut">${dirtyDef() ? "มีการแก้ที่ยังไม่บันทึก" : "ยังไม่มีการแก้"}</span><button class="btn" data-fpx-defundo="1" ${dirtyDef() ? "" : "disabled"}>ยกเลิก</button><button class="btn p" data-fpx-defsave="1" ${dirtyDef() ? "" : "disabled"}>💾 บันทึกค่ากลาง</button></div></div>`;
  }
  function warn(k) { const s = String(k || "").toLowerCase(); return X && X.gameKeys.includes(s) ? `<span class="fp-warn">⚠ ปุ่มนี้เกมหรือสคริปต์อื่นใช้อยู่</span>` : ""; }
  function sysCard() {
    const list = X.list.filter((r) => !q || `${r.name} ${r.res} ${r.id}`.toLowerCase().includes(q));
    const row = (r) => {
      const v = sys[r.id] || r.own || {}, d = X.def;
      const cell = ([k, , type, max]) => {
        const ph = k === "key" ? keyTxt(d.key) : k === "text" ? d.text || r.eff.text || "" : d[k];
        const val = v[k] == null ? "" : k === "key" ? keyTxt(v[k]) : v[k];
        return `<div class="fp-td"><input class="fp-in${v[k] != null && v[k] !== "" ? " own" : ""}" ${type === "number" ? `type="number" step="${k === "rangeM" ? 0.5 : 5}"` : `maxlength="${max}"`} data-fpx-sys="${esc(r.id)}:${k}" value="${esc(val)}" placeholder="${ph === "" ? "ไม่มีชื่อ (กลาง)" : `${esc(ph)} (กลาง)`}">${k === "key" ? warn(val || d.key) : ""}</div>`;
      };
      const dirty = dirtySys(r.id), own = Object.keys(r.own || {}).length;
      return `<div class="fp-tr"><div class="fp-td fp-nm"><b>${esc(r.name)}</b><small>${esc(r.res || r.id)}${r.on ? "" : " · ⏸ ยังไม่ได้เปิด"}</small></div>${FIELDS.map(cell).join("")}
        <div class="fp-td fp-acts"><button class="btn sm p" data-fpx-syssave="${esc(r.id)}" ${dirty ? "" : "disabled"}>💾</button><button class="btn sm" data-fpx-sysreset="${esc(r.id)}" ${own ? "" : "disabled"} title="กลับไปใช้ค่ากลางทุกช่อง">↺</button>${r.on ? "" : `<button class="btn sm" data-fpx-forget="${esc(r.id)}" title="เอาออกจากรายการ">🗑️</button>`}</div></div>`;
    };
    return `<div class="fp-card"><div class="fp-h">🧩 แต่ละระบบ <small>${X.list.length} ระบบ · ระบบที่ใช้ป้าย F กลางจะขึ้นในรายการเอง · ช่องว่าง = ใช้ค่ากลาง</small></div>
      <input class="fp-in fp-q" data-fpx-q="1" placeholder="🔍 ค้นชื่อระบบ" value="${esc(q)}">
      ${X.list.length ? `<div class="fp-tb"><div class="fp-tr fp-th"><div class="fp-td">ระบบ</div>${FIELDS.map(([, t]) => `<div class="fp-td">${t}</div>`).join("")}<div class="fp-td"></div></div>${list.map(row).join("") || `<div class="fp-mut" style="padding:10px">ไม่พบระบบที่ตรงกับคำค้น</div>`}</div>`
        : `<div class="fp-mut" style="padding:10px">ยังไม่มีระบบไหนใช้ป้าย F กลาง · เปิด Portkey_Farm 3.19.0+ แล้วจะขึ้นเอง</div>`}
      <div class="fp-mut">ตัวหนังสือสีทอง = ระบบนี้ตั้งเอง · สีจาง = ใช้ค่ากลาง · กด 💾 ทีละแถว มีผลกับทุกคนทันที</div></div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (!dd) dd = { look: clone(X.look), def: clone(X.def) };
    return `<div class="fp-root">${X.err ? `<div class="fp-warn" style="margin-bottom:8px">บันทึกไฟล์ไม่ได้: ${esc(X.err)}</div>` : ""}${defCard()}${sysCard()}</div>`;
  }
  // ปิดโฟกัสก่อนวาดใหม่ ไม่งั้นช่องที่กำลังพิมพ์ถูกลบกลางทางแล้วเบราว์เซอร์ฟ้อง error
  let drawing = false;
  const redraw = () => { if (drawing) return; drawing = true; try { const a = document.activeElement; if (a && a.blur && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) a.blur(); SX.renderAll(); } finally { drawing = false; } };
  function click(e) {
    const b = e.target.closest("[data-fpx-look],[data-fpx-defsave],[data-fpx-defundo],[data-fpx-syssave],[data-fpx-sysreset],[data-fpx-forget]"); if (!b) return false;
    const d = b.dataset;
    if (d.fpxLook) { const [k, v] = d.fpxLook.split(/:(.+)/); dd.look[k] = k === "ringW" ? Number(v) : v; redraw(); return true; }
    if (d.fpxDefundo) { dd = null; redraw(); return true; }
    if (d.fpxDefsave) { act("saveDef", { look: dd.look, def: dd.def }); return true; }
    if (d.fpxSyssave) { act("saveSys", { id: d.fpxSyssave, v: sys[d.fpxSyssave] || {} }); return true; }
    if (d.fpxSysreset) { delete sys[d.fpxSysreset]; act("resetSys", { id: d.fpxSysreset }); return true; }
    if (d.fpxForget) { act("forget", { id: d.fpxForget }); return true; }
    return false;
  }
  function input(e) {
    const t = e.target, d = t.dataset || {};
    if (d.fpxQ) { q = t.value.trim().toLowerCase(); return false; }
    if (d.fpxDef) { dd.def[d.fpxDef] = ["zCm", "rangeM"].includes(d.fpxDef) ? Number(t.value) : d.fpxDef === "key" ? t.value.trim().toLowerCase() : t.value; return true; }
    if (d.fpxLookn) { dd.look[d.fpxLookn] = Number(t.value); return true; }
    if (d.fpxHex) { if (/^#[0-9a-f]{6}$/i.test(t.value.trim())) dd.look.hex = t.value.trim().toLowerCase(); return true; }
    if (d.fpxImg) { dd.look.bgImage = t.value.trim(); return true; }
    if (d.fpxSys) {
      const [id, k] = d.fpxSys.split(":"), r = X.list.find((x) => x.id === id); if (!r) return true;
      const v = sys[id] || (sys[id] = clone(r.own || {})), raw = t.value.trim();
      if (raw === "") delete v[k]; else v[k] = ["zCm", "rangeM"].includes(k) ? Number(raw) : k === "key" ? raw.toLowerCase() : raw;
      return true;
    }
    return false;
  }
  // พิมพ์เสร็จ (ออกจากช่อง) ค่อยวาดใหม่ จะได้ไม่เด้งเคอร์เซอร์ตอนพิมพ์
  function change(e) { const d = (e.target && e.target.dataset) || {}; if (d.fpxQ || d.fpxDef || d.fpxLookn || d.fpxHex || d.fpxImg || d.fpxSys) { redraw(); return true; } return false; }
  SX.registerPage(ID, {
    render,
    click, input, change,
    data(d) {
      const old = X; X = d;
      if (!old || !dirtyDef()) dd = null;   // ยังไม่ได้แก้ = ใช้ค่าใหม่จากเซิร์ฟ
      for (const id of Object.keys(sys)) { const r = X.list.find((x) => x.id === id); if (!r || JSON.stringify(sys[id]) === JSON.stringify(r.own || {})) delete sys[id]; }
      return true;
    },
  });
})();
