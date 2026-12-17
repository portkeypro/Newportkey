// =====================================================================
// Portkey_Dormitory v0.3.0: หน้า "คัดสรรบ้าน" ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 📍 จุดและเวลา (ตั้งจุดจากที่ยืน · เปิดปิดรับ) · 🎩 ผลคัดสรร (คิว · ผล · ล้างผล)
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "dorm";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "set", find = "";
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const HOUSES = [["Gryffindor", "กริฟฟินดอร์"], ["Slytherin", "สลิธีริน"], ["Ravenclaw", "เรเวนคลอ"], ["Hufflepuff", "ฮัฟเฟิลพัฟ"]];
  const POINTS = [["register", "📝", "จุดลงทะเบียน", "ผู้เล่นยืนใกล้จุดนี้แล้วกด F เพื่อลงทะเบียนและทำแบบทดสอบ", "ยังไม่ตั้ง: ไม่มีปุ่ม F ผู้เล่นพิมพ์คำสั่งลงทะเบียนได้ทุกที่"],
    ["start", "🚶", "จุดเริ่มเดิน", "ถึงคิวแล้วผู้เล่นถูกวาร์ปมาที่จุดนี้ แล้วเดินไปที่หมวกเอง", "ยังไม่ตั้ง: ผู้เล่นเดินจากที่ที่ยืนอยู่"],
    ["hat", "🎩", "จุดหมวกคัดสรร", "ถึงคิวแล้วผู้เล่นเดินมาที่จุดนี้ หมวกจะเริ่มพูดเอง", "ยังไม่ตั้ง: ผู้เล่นกดปุ่ม \"พร้อมแล้ว\" แทน"]];
  const when = (ms) => { if (!ms) return ""; const d = new Date(ms), z = (n) => String(n).padStart(2, "0"); return `${z(d.getDate())}/${z(d.getMonth() + 1)} ${z(d.getHours())}:${z(d.getMinutes())}`; };

  function tabs() {
    const T = [["set", "📍 จุดและเวลา", P("setpoint") || P("open")], ["res", "🎩 ผลคัดสรร", P("view") || P("reset")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "set";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pd="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function status() {
    return `<div class="pd-tip${X.open ? "" : " off"}">เวลาในเกมตอนนี้ <b>${esc(X.clock)}</b> · ${X.open ? "กำลังเปิดรับลงทะเบียน" : "ปิดรับลงทะเบียนอยู่"}${X.forceOpen ? " (เปิดตลอดเวลา)" : ` · เปิดรับ ${esc(X.from)} ถึง ${esc(X.to)}`} · ผู้เล่นพิมพ์ /${esc(X.command)}</div>`;
  }
  function setTab() {
    const out = [status()];
    if (P("setpoint")) {
      out.push(`<div class="sec h">📍 จุดในเกม · ไปยืนตรงจุดแล้วกด "ตั้งตรงนี้"</div>`);
      if (!X.canRead) out.push(`<div class="pd-tip off">⚠️ เซิร์ฟอ่านตำแหน่งของคุณไม่ได้ ตั้งจุดไม่ได้ในตอนนี้</div>`);
      for (const [k, icon, name, hint, unset] of POINTS) {
        const pt = X.points[k] || {};
        const sub = pt.set ? `${hint}<br><span class="pd-mu">ตั้งโดย ${esc(pt.by || "-")} · ${pt.dist == null ? "" : pt.dist < 0 ? "คุณอยู่คนละพื้นที่กับจุดนี้" : `คุณอยู่ห่างจุดนี้ ${pt.dist} ม.`}</span>` : `${hint}<br><span class="pd-mu">${unset}</span>`;
        const right = `<div class="pd-acts">${pt.set ? `<button class="btn sm d" data-pd="clear" data-v="${k}">ลบจุด</button>` : ""}<button class="btn sm p" data-pd="point" data-v="${k}" ${X.canRead ? "" : "disabled"}>📍 ${pt.set ? "ย้ายมาตรงนี้" : "ตั้งตรงนี้"}</button></div>`;
        out.push(SX.row("", `<span class="ic">${icon}</span>`, `${name} ${pt.set ? "✓" : ""}`, sub, right, false));
      }
      out.push(SX.row(`data-pd="radius"`, `<span class="ic">⭕</span>`, "ระยะรอบจุด", "อยู่ห่างจุดไม่เกินนี้ถือว่าถึงแล้ว", `<span class="v">${X.radiusM} ม.</span><span class="ch">›</span>`));
      out.push(SX.row(`data-pd="turnSec"`, `<span class="ic">⏱</span>`, "เวลาที่ให้เดินไปถึงหมวก", "ไม่ถึงทันเวลา = ไปต่อท้ายคิว", `<span class="v">${X.turnSec} วิ</span><span class="ch">›</span>`));
    }
    if (P("open")) {
      out.push(`<div class="sec h">🕔 เวลารับลงทะเบียน</div>`);
      out.push(SX.row("", `<span class="ic">🔓</span>`, "เปิดรับตลอดเวลา", "ไว้ทดสอบ ปิดแล้วกลับไปใช้เวลาด้านล่าง", SX.sw(X.forceOpen, `data-pd="force"`), false));
      out.push(SX.row(`data-pd="hours"`, `<span class="ic">🕔</span>`, "ช่วงเวลาเปิดรับ (เวลาในเกม)", "", `<span class="v">${esc(X.from)} ถึง ${esc(X.to)}</span><span class="ch">›</span>`));
    }
    out.push(`<div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "คัดสรรบ้าน"</div>`);
    return out.join("");
  }
  function resTab() {
    const c = X.counts || {};
    const out = [status()];
    out.push(`<div class="pd-houses">${HOUSES.map(([h, th]) => `<div class="pd-h pd-${h}"><small>${th}</small><b>${Number(c[h]) || 0}</b><small>ยังเล่นอยู่</small></div>`).join("")}</div>`);
    const q = X.queue || [];
    out.push(`<div class="sec h">🪑 พิธีตอนนี้</div>`);
    out.push(`<div class="pd-tip">${X.now ? `${X.now.stage === "turn" ? "ถึงคิวของ" : "หมวกกำลังพิจารณา"} <b>${esc(X.now.name)}</b>` : "ไม่มีใครอยู่ในพิธี"} · รอคิว ${q.length} คน${q.length ? `: ${q.map(esc).join(", ")}` : ""} · กำลังทำแบบทดสอบ ${Number(X.testing) || 0} คน</div>`);
    const all = X.records || [], f = find.trim().toLowerCase();
    const list = f ? all.filter((r) => String(r.name || "").toLowerCase().includes(f) || String(r.houseTh || "").includes(f) || String(r.house || "").toLowerCase().includes(f)) : all;
    out.push(`<div class="sec"><span class="grow">คัดสรรแล้ว ${Number(X.total) || 0} คน${all.length < (Number(X.total) || 0) ? ` (แสดง ${all.length} คนล่าสุด)` : ""}</span><button class="btn sm" data-pd="refresh">↻ รีเฟรช</button></div>`);
    out.push(`<div class="rw"><input id="pd-find" class="in" style="flex:1" maxlength="40" placeholder="ค้นชื่อหรือบ้าน" value="${esc(find)}" /></div>`);
    out.push(list.map((r) => {
      const sc = r.scores ? HOUSES.map(([h]) => `${h[0]}${Number(r.scores[h]) || 0}`).join(" ") : "";
      const right = `<div class="pd-acts"><span class="pd-badge ${esc(r.house)}">${esc(r.houseTh)}</span>${P("reset") ? `<button class="btn sm d" data-pd="reset" data-key="${esc(r.key)}" data-name="${esc(r.name)}">ล้างผล</button>` : ""}</div>`;
      return SX.row("", `<span class="ic">🧙</span>`, `${esc(r.name)}${r.id ? ` <span class="pd-mu">ออนไลน์ [${esc(r.id)}]</span>` : ""}`, `${when(r.at)} · คะแนน ${sc}${r.tied ? " · คะแนนเสมอ" : ""}`, right, false);
    }).join("") || `<div class="empty">${f ? "ไม่พบ" : "ยังไม่มีใครผ่านการคัดสรร"}</div>`);
    return out.join("");
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="pdg">${tabs()}${tab === "res" ? resTab() : setTab()}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-pd]");
    if (!el || el.disabled) return !!e.target.closest(".pdg") && !e.target.closest("input");
    const d = el.dataset, a = d.pd;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "refresh") { SX.get(ID); return true; }
    if (a === "point") { act("setPoint", { which: d.v }); return true; }
    if (a === "clear") { SX.askText("ลบจุดนี้", d.v === "register" ? "ลบแล้วผู้เล่นลงทะเบียนได้ทุกที่" : d.v === "start" ? "ลบแล้วผู้เล่นเดินจากที่ที่ยืนอยู่ตอนถึงคิว" : "ลบแล้วผู้เล่นกดปุ่มพร้อมแล้วแทนการเดินไปที่หมวก", null, () => act("clearPoint", { which: d.v }), { ok: "ลบจุด", danger: true }); return true; }
    if (a === "force") { act("forceOpen", { on: !X.forceOpen }); return true; }
    if (a === "radius") { SX.askText("ระยะรอบจุด", "ตัวเลข 1 ถึง 200 เมตร", String(X.radiusM), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 1 || n > 200) { SX.toast("ต้องเป็นตัวเลข 1 ถึง 200", false); return false; } act("radius", { m: n }); }, { value: String(X.radiusM), ok: "บันทึก" }); return true; }
    if (a === "turnSec") { SX.askText("เวลาที่ให้เดินไปถึงหมวก", "ตัวเลข 10 ถึง 600 วินาที", String(X.turnSec), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 10 || n > 600) { SX.toast("ต้องเป็นตัวเลข 10 ถึง 600", false); return false; } act("turnSec", { sec: n }); }, { value: String(X.turnSec), ok: "บันทึก" }); return true; }
    if (a === "hours") {
      SX.askText("ช่วงเวลาเปิดรับ (เวลาในเกม)", "พิมพ์แบบ 17:00-19:00", `${X.from}-${X.to}`, (v) => {
        const m = /^\s*(\d{1,2}[:.]\d{2})\s*(?:-|ถึง)\s*(\d{1,2}[:.]\d{2})\s*$/.exec(v);
        if (!m) { SX.toast("พิมพ์แบบ 17:00-19:00", false); return false; }
        act("hours", { from: m[1], to: m[2] });
      }, { value: `${X.from}-${X.to}`, max: 20, ok: "บันทึก" });
      return true;
    }
    if (a === "reset") { SX.askText("ล้างผลคัดสรร", `ล้างผลของ ${d.name} คนนี้จะไม่มีบ้าน และลงทะเบียนคัดสรรใหม่ได้`, null, () => act("reset", { key: d.key }), { ok: "ล้างผล", danger: true }); return true; }
    return true;
  }
  function input(e) { if (e.target && e.target.id === "pd-find") { find = e.target.value; SX.renderAll(); return true; } return false; }
  SX.registerPage(ID, { render, click, input, data(d) { X = d; return true; } });
})();
