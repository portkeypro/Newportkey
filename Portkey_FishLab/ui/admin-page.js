// =====================================================================
// Portkey_FishLab v1.4.0: หน้า 🧪 ทดลองปลาลอย ในเมนู ADMIN (sixski-admin v1.9.1+)
// v1.1.0 รายชื่อชุด (กด = เลือกชุดที่ใช้ / ปรับ / เล่นดู) · ท่าตอนถึงมือ · เสียง
// ปุ่มหลัก: 🎯 เริ่มปรับในเกม (ลากลูกศรในฉาก) · ▶ เล่นดู (ปลาลอยตรงหน้า) · เลือกปลาแบบ A/B/C
// =====================================================================
(() => {
  const ID = "fishlab";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null;
  const EASE = { line: "คงที่", slow: "ช้าลงตอนท้าย", hang: "ค้างกลางอากาศ" };
  const pt = (p) => `หน้า ${p.f} · ขวา ${p.r} · สูง ${p.u} ซม.`;
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const c = X.cfg;
    return `<div class="fl">
      ${X.worldObject ? "" : `<div class="fl-warn">⚠️ เซิร์ฟไม่มีคำสั่งวางของในโลก (WorldObject) · ปลาไม่ขึ้น</div>`}
      <div class="fl-tip">ตัวทดลองนี้<b>แยกจากระบบตกปลา</b> ปรับเล่นได้เลย ระบบตกปลาจริงไม่เปลี่ยน<br>ยืนริมน้ำ <b>หันหน้าเข้าน้ำ</b> แล้วกด 🎯 เพื่อลากจุดในเกม</div>
      <div class="sec h">📚 ชุด <span class="fl-sub">กดเพื่อเลือกชุดที่จะปรับและเล่นดู</span></div>
      <div class="fl-chips">${(X.sets || []).map((x) => `<span class="fl-chip${x.id === X.cur ? " on" : ""}" data-fl="pick" data-id="${esc(x.id)}">${esc(x.name)} <small>· ${esc(x.model)} ×${esc(x.scale)}</small></span>`).join("")}</div>
      <div class="fl-tip">สร้างชุดใหม่ / เปลี่ยนชื่อ / ลบชุด ได้ในแผงขวาตอนปรับในเกมค่ะ</div>
      ${SX.row(`data-fl="edit"`, `<span class="ic">🎯</span>`, `เริ่มปรับในเกม · ${esc(X.curName || "")}`, "ลากลูกศร 3 จุด · วงทองหันปลา · ล้อเมาส์ขนาด", `<span class="ch">›</span>`)}
      ${SX.row(`data-fl="play"`, `<span class="ic">▶</span>`, "เล่นดู", "ปลาลอยจากน้ำมาที่มือ ตรงหน้าคุณ 1 รอบ", `<span class="ch">›</span>`)}
      <div class="sec h">🐟 ปลา</div>
      <div class="fl-chips">${X.models.map((m) => `<span class="fl-chip${c.model === m ? " on" : ""}" data-fl="model" data-v="${esc(m)}">แบบ ${esc(m)}</span>`).join("")}</div>
      <div class="sec h">📍 ค่าของชุด "${esc(X.curName || "")}"</div>
      ${SX.row("", `<span class="ic">💧</span>`, "จุดโผล่จากน้ำ", esc(pt(c.start)), "")}
      ${SX.row("", `<span class="ic">⛰</span>`, "จุดสูงสุด", esc(pt(c.peak)), "")}
      ${SX.row("", `<span class="ic">✋</span>`, "จุดถึงมือ", esc(pt(c.end)), "")}
      ${SX.row("", `<span class="ic">⏱</span>`, `ลอย ${(c.ms / 1000).toFixed(1)} วิ · ${esc(EASE[c.ease] || c.ease)}`, `ค้าง ${c.hang} · ดิ้นส่าย ${c.wiggle}° · ลื่น ${c.stepMs} ms`, "")}
      ${SX.row("", `<span class="ic">🔄</span>`, `ขนาด ×${c.scale}`, `ก้ม ${c.pitch}° · ตะแคง ${c.roll}° · หัน ${c.yaw}°`, "")}
      ${SX.row("", `<span class="ic">🙌</span>`, "ท่าตอนถึงมือ", esc(c.pose === "custom" ? (c.poseClip ? "ท่าที่พิมพ์เอง" : "พิมพ์เอง (ยังว่าง)") : ((X.poses || []).find((x) => x.id === (c.pose || "")) || { label: "ไม่ใช้ท่า" }).label) + ` · ค้าง ${(c.holdMs / 1000).toFixed(1)} วิ`, "")}
      ${SX.row("", `<span class="ic">🔊</span>`, "เสียง", ["start", "peak", "trail", "end"].map((k) => `${{ start: "💦", peak: "⛰️", trail: "🌊", end: "✨" }[k]} ${esc(((f) => (f ? (X.soundNames || {})[f] || f : "-"))(c.sounds && c.sounds[k] && c.sounds[k].file))}`).join(" · "), "")}
      ${SX.row("", `<span class="ic">✨</span>`, "เอฟเฟกต์", X.effects ? ["start", "peak", "trail", "end"].map((k) => { const r = c.fx && c.fx[k] && c.fx[k].set; const x = r ? (X.fxSets || []).find((q) => q.ref === r) : null; return `${{ start: "💦", peak: "⛰️", trail: "🌊", end: "✨" }[k]} ${esc(r ? (x ? x.name : "ชุดถูกลบแล้ว") : "-")}`; }).join(" · ") : "ไม่พบ Portkey_Effects (ensure ก่อน)", "")}
      ${SX.row(`data-fl="reset"`, `<span class="ic">↩</span>`, "กลับเป็นค่าเริ่มต้น", "ล้างค่าที่ปรับทั้งหมด", `<span class="ch">›</span>`)}
      <div class="fl-tip">เช็กในเกม: พิมพ์ <b>/fishlabcheck</b> · ปรับ: <b>/fishlab</b> · เล่นดู: <b>/fishlabplay</b></div>
    </div>`;
  }
  function click(e) {
    const el = e.target.closest && e.target.closest("[data-fl]");
    if (!el || !X) return false;
    const a = el.dataset.fl;
    if (a === "edit") { act("edit"); return true; }
    if (a === "play") { act("play"); return true; }
    if (a === "pick") { act("pick", { id: el.dataset.id }); return true; }
    if (a === "model") { act("model", { v: el.dataset.v }); return true; }
    if (a === "reset") { act("reset"); return true; }
    return false;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
