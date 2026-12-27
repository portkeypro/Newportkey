// =====================================================================
// Portkey_BroomRace v1.2.0: หน้า 🏁 สนามแข่ง ในเมนู ADMIN (sixski-admin v1.9.0+) · มี Portkey_Mounts = เป็นแท็บในหน้า พาหนะ
// สร้างสนามที่แท่นแข่งของเกม · เพิ่มจุดตรงที่ยืน · ⚡ ฟองเร่ง · พ้อยท์ / รางวัล · ลองบิน · 10 อันดับ
// =====================================================================
(() => {
  const ID = "broomrace";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, sel = "";

  function map(t) {
    const pts = t.points; if (!pts.length) return `<div class="br-map empty">ยังไม่มีจุด · บินไปแล้วกด 📍 เพิ่มจุดตรงที่ยืน</div>`;
    const all = pts.concat(t.sign ? [t.sign] : []);
    const xs = all.map((q) => q.x), ys = all.map((q) => q.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const W = 520, H = 300, pad = 26, s = Math.min((W - pad * 2) / Math.max(1, x1 - x0), (H - pad * 2) / Math.max(1, y1 - y0));
    const P = (q) => [pad + (q.x - x0) * s + ((W - pad * 2) - (x1 - x0) * s) / 2, pad + (q.y - y0) * s + ((H - pad * 2) - (y1 - y0) * s) / 2].map((v) => Math.round(v));
    const path = pts.map((q, i) => `${i ? "L" : "M"}${P(q).join(" ")}`).join(" ");
    const dots = pts.map((q, i) => { const [x, y] = P(q); const last = i === pts.length - 1; return `<circle cx="${x}" cy="${y}" r="${last ? 9 : 7}" class="${last ? "fin" : "ring"}"/>${q.boost ? `<circle cx="${x + 11}" cy="${y - 11}" r="5" class="bst"/>` : ""}<text x="${x}" y="${y + 4}">${i + 1}</text>`; }).join("");
    const sg = t.sign ? (() => { const [x, y] = P(t.sign); return `<text x="${x}" y="${y - 12}" class="sg">🏁</text>`; })() : "";
    const me = X.me && t.sign ? (() => { const [x, y] = P(X.me); return x > 0 && y > 0 && x < W && y < H ? `<circle cx="${x}" cy="${y}" r="5" class="me"/>` : ""; })() : "";
    return `<svg class="br-map" viewBox="0 0 ${W} ${H}"><path d="${path}"/>${dots}${sg}${me}</svg><div class="br-leg">● ห่วง · <span class="g">●</span> เส้นชัย · <span class="b">●</span> ฟองเร่ง · <span class="m">●</span> คุณ · มุมมองจากด้านบน</div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const warn = (!X.bag ? `<div class="br-warn">⚠️ ไม่พบ Portkey_Bag · จ่ายรางวัลเป็นเงินไม่ได้</div>` : "") + (!X.dun ? `<div class="br-warn">⚠️ ไม่พบ sixski-dungeon · จ่ายรางวัลเป็น EXP ไม่ได้</div>` : "");
    if (!X.tracks.find((t) => t.id === sel)) sel = X.tracks.length ? X.tracks[0].id : "";
    const tabs = X.tracks.map((t) => `<span class="br-tab${t.id === sel ? " on" : ""}" data-br="sel" data-id="${esc(t.id)}">${t.on ? "" : "⏸ "}${esc(t.name)}</span>`).join("")
      + `<span class="br-tab add" data-br="create">＋ สร้างสนามใหม่ตรงนี้</span>`
      + `<span class="br-tab add" data-br="gameNew">🎮 สร้างจากด่านของเกม</span>`;
    const head = `<div class="br">${warn}<div class="br-tip">สร้างสนาม: ยืนใกล้แท่นแข่งของเกม (เช่น ${esc(X.pad)} ข้างสนามควิดดิช) แล้วกด ＋ สร้างสนามใหม่ · ป้ายเริ่มอยู่ตรงที่ยืน<br>จากนั้นขี่ไม้กวาดบินไปตามเส้นทาง กด 📍 เพิ่มจุดตรงที่ยืน ทีละจุด (อย่างน้อย 3 จุด · จุดสุดท้าย = เส้นชัย)<br>ผู้เล่นยืนที่ป้ายแล้วกด F หรือพิมพ์ <code>/race</code> · เช็กด้วย <code>/checkrace</code></div>
      <div class="br-chips"><span class="br-chip y" data-br="warpPad">🌀 วาร์ปไปแท่น ${esc(X.pad)}</span></div>
      <div class="br-tabs">${tabs}</div>`;
    const t = X.tracks.find((x) => x.id === sel);
    if (!t) return `${head}<div class="empty">ยังไม่มีสนาม</div><div class="sec h">v${esc(X.version)}</div></div>`;
    const R = (k, label, sub, val) => SX.row(`data-br="edit" data-k="${k}"`, "", label, sub, `<span class="v">${val}</span><span class="ch">›</span>`);
    const settings = [
      R("name", "ชื่อสนาม", "", esc(t.name)),
      SX.row("", "", "เปิดให้ผู้เล่นแข่ง", t.points.length < 3 ? "ต้องมีอย่างน้อย 3 จุดก่อน" : "", SX.sw(t.on, `data-br="toggle"`), false),
      SX.row("", "", "แท่นแข่งของเกม", "ผู้เล่นต้องเริ่มใกล้แท่นนี้ เกมถึงโหลดสนาม", `<span class="v">${esc(t.raceId)}${t.d != null ? ` · ห่างคุณ ${t.d} ม.` : ""}</span>`, false),
      R("perRing", "พ้อยท์ต่อห่วง", "", t.perRing),
      R("finish", "โบนัสเข้าเส้นชัย", "", t.finish),
      R("record", "โบนัสทำลายสถิติสนาม", "", t.record),
      R("pay", "จ่ายเป็น", "เงินเข้ากระเป๋า หรือ EXP", t.pay === "exp" ? "EXP" : "เงิน"),
      R("perDay", "ได้รางวัลวันละ", "ต่อตัวละคร ต่อสนาม · 0 = ไม่จำกัด", t.perDay ? `${t.perDay} รอบ` : "ไม่จำกัด"),
      R("limitSec", "เวลาจำกัด", "เกินนี้ไม่นับรอบ", `${t.limitSec} วิ`),
    ].join("");
    const pts = t.points.map((q, i) => SX.row("", `<span class="ic">${i === t.points.length - 1 ? "🏆" : "⭕"}</span>`, `จุดที่ ${i + 1}${q.boost ? " · ⚡ ฟองเร่ง" : ""}`, `สูง ${Math.round(q.z / 100)} ม.`,
      `<button class="btn sm" data-br="boost" data-p="${i}" title="ฟองเร่ง">⚡</button><button class="btn sm" data-br="gotoPt" data-p="${i}" title="วาร์ปไปจุดนี้">📍</button><button class="btn sm d" data-br="delPt" data-p="${i}">🗑</button>`, false)).join("");
    const best = t.best.length ? t.best.map((b, i) => SX.row("", "", `${i + 1}. ${esc(b.name)}${SX.sub ? SX.sub(b.sub) : ""}`, "", `<span class="v">${esc(b.time)}</span>`, false)).join("") : `<div class="empty">ยังไม่มีใครเข้าเส้นชัย</div>`;
    return `${head}
      ${map(t)}
      <div class="br-chips">
        <span class="br-chip g" data-br="add">📍 เพิ่มจุดตรงที่ยืน (${t.points.length}/${X.maxPoints})</span>
        <span class="br-chip y" data-br="boostLast">⚡ ฟองเร่งที่จุดล่าสุด</span>
        <span class="br-chip r" data-br="undo">↶ ลบจุดล่าสุด</span>
      </div>
      <div class="br-chips">
        <span class="br-chip" data-br="test">▶ ลองบินเอง</span>
        <span class="br-chip" data-br="stop">⏹ หยุดรอบของฉัน</span>
        <span class="br-chip" data-br="goto">🏁 วาร์ปไปป้าย</span>
        <span class="br-chip" data-br="sign">📌 ย้ายป้ายมาตรงที่ยืน</span>
        <span class="br-chip y" data-br="gameTrack">🎮 ใช้เส้นทางของเกม</span>
      </div>
      <div class="sec h">⚙️ ตั้งค่า${t.racing ? ` · กำลังแข่ง ${t.racing} คน` : ""}</div>${settings}
      <div class="sec h">⭕ จุดในสนาม ${t.points.length} จุด · ฟองเร่ง ${t.points.filter((q) => q.boost).length}${t.lengthM ? ` · ยาวประมาณ ${t.lengthM} ม.` : ""}</div>${pts || `<div class="empty">ยังไม่มีจุด</div>`}
      <div class="sec h">📋 5 อันดับแรก <button class="btn sm" data-br="resetBest">ล้าง</button></div>${best}
      <div class="br-chips"><span class="br-chip r" data-br="clear">ล้างจุดทั้งหมด</span><span class="br-chip r" data-br="del">🗑 ลบสนามนี้</span></div>
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "สนามแข่ง" · v${esc(X.version)}</div></div>`;
  }
  function askNum(title, cur, unit, lo, hi, fn) { SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(Math.round(n)); }, { value: String(cur), ok: "บันทึก" }); }
  const NUMS = { perRing: ["พ้อยท์ต่อห่วง", "", 0, 100000], finish: ["โบนัสเข้าเส้นชัย", "", 0, 1000000], record: ["โบนัสทำลายสถิติ", "", 0, 1000000], perDay: ["ได้รางวัลวันละกี่รอบ", "รอบ (0 = ไม่จำกัด)", 0, 50], limitSec: ["เวลาจำกัด", "วินาที", 30, 1800] };
  function edit(t, k) {
    if (k === "name") return SX.askText("ชื่อสนาม", "ไม่เกิน 30 ตัว", t.name, (v) => { if (!v.trim()) return false; act("set", { id: t.id, name: v.trim() }); }, { value: t.name, max: 30, ok: "บันทึก" });
    if (k === "pay") return SX.pickList("จ่ายรางวัลเป็น", [["money", "💰 เงิน", "เข้ากระเป๋า Portkey_Bag"], ["exp", "⭐ EXP", "ผ่าน sixski-dungeon"]], t.pay, (v) => { act("set", { id: t.id, pay: v }); });
    const n = NUMS[k]; if (n) askNum(n[0], t[k], n[1], n[2], n[3], (v) => act("set", { id: t.id, [k]: v }));
  }
  function click(e) {
    const el = e.target.closest("[data-br]"); if (!el || el.disabled) return !!e.target.closest(".br");
    const d = el.dataset, a = d.br, t = X && X.tracks.find((x) => x.id === sel);
    if (a === "sel") { sel = d.id; SX.renderAll(); return true; }
    if (a === "create") { SX.askText("สร้างสนามใหม่", "ยืนใกล้แท่นแข่งของเกมก่อน · ป้ายเริ่มจะอยู่ตรงที่ยืน", "ชื่อสนาม", (v) => { if (!v.trim()) return false; act("create", { name: v.trim() }); }, { max: 30, ok: "สร้าง" }); return true; }
    if (a === "gameNew") { SX.askText("สร้างจากด่านของเกม", "ยืนใกล้แท่นแข่งของเกม · ห่วงจะอยู่ตามด่านเดิม · ป้ายเริ่มอยู่ตรงที่ยืน", "ชื่อสนาม", (v) => { act("gameTrack", { name: v.trim() }); }, { max: 30, ok: "สร้าง" }); return true; }
    if (a === "warpPad") { act("warpPad", t ? { id: t.id } : {}); return true; }
    if (!t) return true;
    const id = t.id;
    if (a === "edit") { edit(t, d.k); return true; }
    if (a === "toggle") { act("set", { id, on: !t.on }); return true; }
    if (a === "add") { act("addPoint", { id }); return true; }
    if (a === "boostLast") { act("boost", { id }); return true; }
    if (a === "boost") { act("boost", { id, point: Number(d.p) }); return true; }
    if (a === "gotoPt") { act("goto", { id, point: Number(d.p) }); return true; }
    if (a === "delPt") { act("delPoint", { id, point: Number(d.p) }); return true; }
    if (a === "undo") { act("undo", { id }); return true; }
    if (a === "test") { act("test", { id }); return true; }
    if (a === "stop") { act("stopMine", { id }); return true; }
    if (a === "goto") { act("goto", { id }); return true; }
    if (a === "sign") { act("sign", { id }); return true; }
    if (a === "resetBest") { SX.askText("ล้างตารางอันดับ", `ล้างสถิติทั้งหมดของ "${t.name}"?`, null, () => act("resetBest", { id }), { ok: "ล้าง", danger: true }); return true; }
    if (a === "gameTrack") { if (!t.points.length) { act("gameTrack", { id }); return true; } SX.askText("ใช้เส้นทางของเกม", `แทนจุดเดิม ${t.points.length} จุดของ "${t.name}" ด้วยเส้นทางของด่านเกม? (ยืนใกล้แท่นแข่ง · ป้ายเริ่มย้ายมาตรงที่ยืน)`, null, () => act("gameTrack", { id }), { ok: "ใช้เส้นทางของเกม" }); return true; }
    if (a === "clear") { SX.askText("ล้างจุดทั้งหมด", `ล้างจุดทั้งหมดของ "${t.name}"? ต้องวางเส้นทางใหม่`, null, () => act("clear", { id }), { ok: "ล้าง", danger: true }); return true; }
    if (a === "del") { SX.askText("ลบสนาม", `ลบ "${t.name}" พร้อมตารางอันดับ?`, null, () => act("del", { id }), { ok: "ลบ", danger: true }); return true; }
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
  // v1.2.0 ให้หน้า 🐎 พาหนะ (Portkey_Mounts) วาดหน้านี้เป็นแท็บ 🏁 สนามแข่ง
  SX.race = { id: ID, render, click };
})();
