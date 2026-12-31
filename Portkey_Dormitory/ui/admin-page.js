// =====================================================================
// Portkey_Dormitory v0.12.0: หน้า "คัดสรรบ้าน" ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 📍 จุดและเวลา (ตั้งจุดจากที่ยืน · เก้าอี้หมวก · เปิดปิดรับ) · 🔊 เสียงหมวก · 🎩 ผลคัดสรร (คิว · ผล · ย้ายบ้าน · ล้างผล) · 🧥 ชุดประจำบ้าน (v0.3.22)
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "dorm";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "set", find = "", oFind = "", oSet = "School", oG = "M", oColor = "", dock = false;
  // v0.3.23 หน้าต่างหดชิดขวา: เลือกชุดแล้วเห็นตัวละครที่ใส่ชุดนั้นไปด้วย (เหมือนแอดมินเดิม)
  const st = document.createElement("style");
  st.textContent = `body.pd-dock .app{position:fixed!important;left:auto!important;right:16px!important;top:50%!important;transform:translateY(-50%)!important;width:430px!important;max-width:40vw!important;height:auto!important;max-height:86vh!important;grid-template-columns:1fr!important}
body.pd-dock .app .side{display:none!important}
body.pd-dock .app .main{max-height:calc(86vh - 20px)}`;
  document.head.appendChild(st);
  // v0.3.26 วาดหน้าใหม่แล้วเคอร์เซอร์เด้งไปหน้าสุด (พิมพ์ gryf ได้ fyrg) = ย้ายกลับไปท้ายข้อความ
  function caretEnd(elId, pos) { const el = document.getElementById(elId); if (el) { try { const n = pos == null ? el.value.length : Math.min(pos, el.value.length); el.focus(); el.setSelectionRange(n, n); } catch { /* ไม่เป็นไร */ } } }
  // v0.3.26 หน้าต่างเลือกชุด: ↑↓ เลื่อนและลองใส่ · ←→ หมุนตัว · Enter บันทึก · Esc ยกเลิก (ใส่ชิ้นเดิมคืน)
  let pk = null;   // { slot, i, orig, tried, timer }
  // v0.3.31 ลองก่อน แล้วค่อยกด 💾 บันทึก · draft["set|g|slot"] = รหัสที่ลองอยู่ (ยังไม่บันทึก)
  const draft = {};
  const dk = (slot) => `${oSet}|${oG}|${slot}`;
  const savedOf = (slot) => (((((X && X.outfits) || {})[oSet] || {})[oG]) || {})[slot] || "";
  const isDraft = (slot) => Object.prototype.hasOwnProperty.call(draft, dk(slot));
  const shownOf = (slot) => (isDraft(slot) ? draft[dk(slot)] : savedOf(slot));
  const drafts = () => Object.keys(draft).filter((k) => k.startsWith(`${oSet}|${oG}|`)).map((k) => [k.split("|")[2], draft[k]]);
  function tryGear(slot, id) {
    if (id === savedOf(slot)) delete draft[dk(slot)]; else draft[dk(slot)] = id;
    if (id) act("outfitWear", { id });
    if (!dock) setDock(true);
    SX.renderAll();
  }
  function undraft(slot) { const had = isDraft(slot); delete draft[dk(slot)]; const s = savedOf(slot); if (had && s) act("outfitWear", { id: s }); }
  const sheetOpen = () => { const s = document.getElementById("sheet"); return !!s && !s.classList.contains("hidden"); };
  function pkOps() { const b = document.getElementById("sheet-box"); return b ? [...b.querySelectorAll(".op[data-pick]")] : []; }
  function pkMark(ops) {
    ops.forEach((o, k) => { o.style.background = k === pk.i ? "#2f6fdb" : ""; });
    const o = ops[pk.i]; if (o) o.scrollIntoView({ block: "nearest" });
  }
  function pkMove(step) {
    const ops = pkOps(); if (!ops.length) return;
    pk.i = pk.i < 0 ? (step > 0 ? 0 : ops.length - 1) : Math.max(0, Math.min(ops.length - 1, pk.i + step));
    pkMark(ops);
    const id = ops[pk.i].dataset.pick;
    if (!dock) setDock(true);
    clearTimeout(pk.timer);
    // v0.3.29 เลื่อนแล้วเลือกเลย: บันทึก + ใส่ (ไม่ต้อง Enter)
    const h = document.querySelector("#sheet-box h4");
    if (h) { if (!h.dataset.base) h.dataset.base = h.textContent; h.textContent = `${h.dataset.base} · กำลังลอง: ${id}`; }
    // v0.3.31 เลื่อนแล้วลองใส่ทันที (ยังไม่บันทึก กด 💾 บันทึก ในแผง)
    pk.timer = setTimeout(() => { if (pk && id) { pk.tried = id; tryGear(pk.slot, id); } }, 250);
  }
  document.addEventListener("keydown", (e) => {
    if (!pk) return;
    if (!sheetOpen()) { pk = null; return; }
    const k = e.key;
    if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); e.stopImmediatePropagation(); pkMove(k === "ArrowDown" ? 1 : -1); return; }
    if (k === "ArrowLeft" || k === "ArrowRight") { e.preventDefault(); e.stopImmediatePropagation(); if (dock) act("fitView", { turn: k === "ArrowLeft" ? -45 : 45 }); return; }
    if (k === "Enter") { const o = pkOps()[pk.i]; if (o) { e.preventDefault(); e.stopImmediatePropagation(); clearTimeout(pk.timer); pk = null; o.click(); } return; }
    if (k === "Delete") {
      e.preventDefault(); e.stopImmediatePropagation();
      const ops = pkOps(), o = ops[pk.i]; if (!o) return;
      act("gearHide", { id: o.dataset.pick });
      o.remove();
      const rest = pkOps(); if (!rest.length) { pk.i = -1; return; }
      pk.i = Math.min(pk.i, rest.length - 1) - 1; pkMove(1);
      return;
    }
    if (k === "Escape") {
      const p = pk; pk = null; clearTimeout(p.timer);
      if (p.tried) { undraft(p.slot); SX.renderAll(); }
    }
  }, true);
  // v0.3.29 รายการชุดของช่องนี้ ตัดชิ้นที่ซ่อนไว้ของเพศที่กำลังตั้ง และกรองตามคำค้น
  function gearFor(slot) {
    const all = ((X && X.gearList) || {})[slot] || [], hid = new Set((((X && X.gearHidden) || {})[oG]) || []), q = oFind.trim().toLowerCase();
    return all.filter((x) => !hid.has(x) && (!q || x.toLowerCase().includes(q)));
  }
  function pickGear(slot, id) { tryGear(slot, id); }
  function setDock(on) {
    on = !!on;
    if (on === dock) return;
    dock = on;
    document.body.classList.toggle("pd-dock", dock);
    // v0.3.25 หดแล้ว: กล้องถอยดูทั้งตัว ตัวละครถูกตรึง สลับเพศตามปุ่มที่เลือก · ขยายกลับ = คืนทุกอย่าง
    act("fitView", dock ? { on: true, ...(oColor ? { house: oColor } : {}) } : { on: false });
    if (!dock) { oColor = ""; const n = drafts().length; if (n) SX.toast(`ยังไม่บันทึก ${n} ช่อง · กด 💾 บันทึก ก่อน ไม่งั้นชุดที่ลองจะไม่ถูกเก็บ`, false); }
  }
  // v0.4.0 ชุดประจำบ้านย้ายไปหน้า 🎓 ชุดนักเรียน (sixski-admin 1.14.0+) หน้านั้นเรียกส่วนนี้ไปวาด · เมนูรุ่นเก่ายังเป็นแท็บในหน้านี้
  const FIT = SX.fit || null;
  const fitOpen = () => (SX.S.page === ID && tab === "fit") || (SX.S.page === "fit" && !!FIT && FIT.part === "dorm");
  setInterval(() => { if (dock && !fitOpen()) setDock(false); }, 300);
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const HOUSES = [["Gryffindor", "กริฟฟินดอร์"], ["Slytherin", "สลิธีริน"], ["Ravenclaw", "เรเวนคลอ"], ["Hufflepuff", "ฮัฟเฟิลพัฟ"]];
  const POINTS = [["register", "📝", "จุดลงทะเบียน", "ผู้เล่นยืนใกล้จุดนี้แล้วกด F เพื่อลงทะเบียนและทำแบบทดสอบ", "ยังไม่ตั้ง: ไม่มีปุ่ม F ผู้เล่นพิมพ์คำสั่งลงทะเบียนได้ทุกที่"],
    ["start", "🚶", "จุดเริ่มเดิน", "ถึงคิวแล้วผู้เล่นถูกวาร์ปมาที่จุดนี้ แล้วเดินไปนั่งเก้าอี้หมวกเอง", "ยังไม่ตั้ง: ผู้เล่นเดินจากที่ที่ยืนอยู่"],
    ["hat", "🪑", "เก้าอี้หมวกคัดสรร", "ผู้เล่นที่ถึงคิวจะเดินมานั่งเอง แล้วหมวกพูด", "ยังไม่วาง: ผู้เล่นไม่ได้เดินไปนั่ง ต้องกดปุ่ม \"พร้อมแล้ว\" แทน"]];
  const who = (r) => esc(r.name) + (!r.sub && r.acc ? ` <span class="pd-mu">${esc(r.acc)}</span>` : "");   // ชื่อตัวละคร · sixski-admin รุ่นเก่า = ชื่อบัญชีตัวเล็ก
  const sub2 = (r) => (SX.sub ? SX.sub(r.sub) : "");   // v0.11.0 บรรทัดสอง: ชื่อ Discord
  const when = (ms) => { if (!ms) return ""; const d = new Date(ms), z = (n) => String(n).padStart(2, "0"); return `${z(d.getDate())}/${z(d.getMonth() + 1)} ${z(d.getHours())}:${z(d.getMinutes())}`; };

  function tabs() {
    const T = [["set", "📍 จุดและเวลา", P("setpoint") || P("open")], ["voice", "🔊 เสียงหมวก", P("setpoint") && !!X.voice], ["res", "🎩 ผลคัดสรร", P("view") || P("reset")], ["fit", "🧥 ชุดประจำบ้าน", P("outfit") && !FIT]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "set";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pd="tab" data-v="${k}">${l}</button>`).join("")}</div>${SX.links ? SX.links([["fit", "🎓 ชุดนักเรียน"]]) : ""}`;
  }
  function status() {
    return `<div class="pd-tip${X.open ? "" : " off"}">เวลาในเกมตอนนี้ <b>${esc(X.clock)}</b> · ${X.open ? "กำลังเปิดรับลงทะเบียน" : "ปิดรับลงทะเบียนอยู่"}${X.forceOpen ? " (เปิดตลอดเวลา)" : ` · เปิดรับ ${esc(X.from)} ถึง ${esc(X.to)}`} · ผู้เล่นพิมพ์ /${esc(X.command)}</div>`;
  }
  function setTab() {
    const out = [status()];
    if (P("setpoint")) {
      out.push(`<div class="sec h">📍 จุดในเกม · ไปยืนตรงจุดแล้วกด "ตั้งตรงนี้"</div>`);
      if (!X.chairOk) out.push(`<div class="pd-tip bad">${X.chairOld ? "เก้าอี้หมวกต้องวางใหม่ 1 ครั้ง: ตอนนี้เก้าอี้เป็นของคัดสรรบ้านเอง" : "ยังไม่ได้วางเก้าอี้หมวก: ผู้เล่นที่ถึงคิวจะไม่เดินไปนั่ง"} · ไปยืนตรงที่จะวาง แล้วกด "เลือกและวางเก้าอี้"</div>`);
      if (!X.canRead) out.push(`<div class="pd-tip off">⚠️ เซิร์ฟอ่านตำแหน่งของคุณไม่ได้ ตั้งจุดไม่ได้ในตอนนี้</div>`);
      for (const [k, icon, name, hint, unset] of POINTS) {
        const pt = X.points[k] || {};
        const sub = pt.set ? `${hint}<br><span class="pd-mu">ตั้งโดย ${esc(pt.by || "-")} · ${pt.dist == null ? "" : pt.dist < 0 ? "คุณอยู่คนละพื้นที่กับจุดนี้" : `คุณอยู่ห่างจุดนี้ ${pt.dist} ม.`}</span>` : `${hint}<br><span class="pd-mu">${unset}</span>`;
        if (k === "hat") {
          const ok = X.chairOk, dis = X.canRead ? "" : "disabled";
          out.push(SX.row("", `<span class="ic">${icon}</span>`, `${name} ${ok ? "✓" : ""}`, ok ? `แบบ: ${esc(pt.name)} · ${sub}` : sub, `<div class="pd-acts pd-wrap">${pt.set ? `<button class="btn sm d" data-pd="clear" data-v="hat">ลบ</button>` : ""}${ok ? `<button class="btn sm" data-pd="tune" data-v="place" ${dis}>ย้ายมาตรงหน้าฉัน</button><button class="btn sm p" data-pd="tune" data-v="chair">🎯 จัดเก้าอี้</button>` : `<button class="btn sm p" data-pd="tune" data-v="place" ${dis}>🪑 เลือกและวางเก้าอี้</button>`}</div>`, false));
          if (ok) {
            out.push(SX.row("", `<span class="ic">🎩</span>`, "ตำแหน่งหมวกคัดสรร", X.hatOk ? "ลากและหมุนหมวกบนหัวตัวละครของคุณในเกมด้วยเมาส์" : "ยังไม่ได้จัด: หมวกอาจไม่ตรงหัว กดจัดหมวกแล้วลากให้พอดี 1 ครั้ง", `<div class="pd-acts"><button class="btn sm p" data-pd="tune" data-v="hat">🎩 จัดหมวก</button></div>`, false));
            out.push(SX.row("", `<span class="ic">🧪</span>`, "ลองพิธี", "เดินไปนั่ง ใส่หมวก และประกาศบ้านให้คุณดู ไม่บันทึกบ้าน", `<div class="pd-acts"><button class="btn sm" data-pd="tryRite">🧪 ลอง</button></div>`, false));
          }
          continue;
        }
        const right = `<div class="pd-acts">${pt.set ? `<button class="btn sm d" data-pd="clear" data-v="${k}">ลบจุด</button>` : ""}<button class="btn sm p" data-pd="point" data-v="${k}" ${X.canRead ? "" : "disabled"}>📍 ${pt.set ? "ย้ายมาตรงนี้" : "ตั้งตรงนี้"}</button></div>`;
        out.push(SX.row("", `<span class="ic">${icon}</span>`, `${name} ${pt.set ? "✓" : ""}`, sub, right, false));
      }
      out.push(SX.row(`data-pd="radius"`, `<span class="ic">⭕</span>`, "ระยะรอบจุด", "ยืนห่างจุดลงทะเบียนไม่เกินนี้ถึงกด F ได้", `<span class="v">${X.radiusM} ม.</span><span class="ch">›</span>`));
      out.push(SX.row(`data-pd="sitSec"`, `<span class="ic">🪑</span>`, "เวลานั่งเก้าอี้หมวก", "นั่งอย่างน้อยเท่านี้ ถ้าเสียงหมวกยาวกว่าจะนั่งจนพูดจบ", `<span class="v">${X.sitSec} วิ</span><span class="ch">›</span>`));
      if (!X.chairOk) out.push(SX.row(`data-pd="turnSec"`, `<span class="ic">⏱</span>`, "เวลาให้กด \"พร้อมแล้ว\"", "ไม่กดทันเวลา = ไปต่อท้ายคิว", `<span class="v">${X.turnSec} วิ</span><span class="ch">›</span>`));
    }
    if (P("open")) {
      out.push(`<div class="sec h">🕔 เวลารับลงทะเบียน</div>`);
      out.push(SX.row("", `<span class="ic">🔓</span>`, "เปิดรับตลอดเวลา", "ไว้ทดสอบ ปิดแล้วกลับไปใช้เวลาด้านล่าง", SX.sw(X.forceOpen, `data-pd="force"`), false));
      out.push(SX.row(`data-pd="hours"`, `<span class="ic">🕔</span>`, "ช่วงเวลาเปิดรับ (เวลาในเกม)", "", `<span class="v">${esc(X.from)} ถึง ${esc(X.to)}</span><span class="ch">›</span>`));
    }
    out.push(`<div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "คัดสรรบ้าน"</div>`);
    return out.join("");
  }
  // ---------------- v0.5.0 🔊 เสียงหมวก ----------------
  const VT = { t1: "", t2: "", house: "", tie: "" };   // ประโยคที่จะลองฟัง ("" = สุ่ม / ไม่เสมอ)
  let upLeft = 0;
  const secTh = (n) => `${(Math.round(n * 10) / 10).toFixed(1)} วิ`;
  function voiceTab() {
    const V = X.voice, have = V.slots.filter((s) => s.sec).length, miss = V.slots.length - have, tr = Object.fromEntries(V.traits), hs = Object.fromEntries(HOUSES);
    const out = [`<div class="pd-tip${miss ? " off" : ""}">${miss ? `มีเสียงแล้ว <b>${have}</b> จาก ${V.slots.length} · ประโยคที่เสียงขาด หมวกจะขึ้นเป็นตัวหนังสืออย่างเดียว` : `เสียงครบทั้ง ${V.slots.length} เสียงแล้ว`}</div>`];
    out.push(`<div class="sec"><span class="grow">อัปโหลด</span><button class="btn sm" data-pd="vload">↻ โหลดเสียงใหม่</button><button class="btn sm p" data-pd="vup" ${upLeft ? "disabled" : ""}>${upLeft ? `กำลังส่ง เหลือ ${upLeft} ไฟล์` : "⬆ เลือกไฟล์ .mp3 หลายไฟล์"}</button></div>`);
    out.push(`<div class="pd-mu pd-pad">ชื่อไฟล์ตรงกับสคริปต์ ระบบใส่ช่องให้เอง · ไฟล์ละไม่เกิน 500 KB<br>กดแล้วหน้าต่างเลือกไฟล์ไม่ขึ้น: วางไฟล์ในโฟลเดอร์ <b>${esc(V.dir)}</b> บนเซิร์ฟ แล้วกด โหลดเสียงใหม่</div>`);
    const pick = (k, label, v) => `<button class="btn sm" data-pd="vpick" data-v="${k}">${label}: ${esc(v)}</button>`;
    out.push(`<div class="sec h">ลองฟังทั้งประโยค (ได้ยินคนเดียว)</div><div class="pd-acts pd-wrap">${pick("t1", "นิสัย 1", tr[VT.t1] || "สุ่ม")}${pick("t2", "นิสัย 2", tr[VT.t2] || "สุ่ม")}${pick("house", "บ้าน", hs[VT.house] || "สุ่ม")}${pick("tie", "คะแนนเสมอกับ", hs[VT.tie] || "ไม่เสมอ")}<button class="btn sm p" data-pd="vplay">▶ ฟัง</button></div>`);
    out.push(`<div class="sec h">การเล่นเสียง</div>`);
    const num = (k, ic, a, b, v) => SX.row(`data-pd="vset" data-v="${k}"`, `<span class="ic">${ic}</span>`, a, b, `<span class="v">${v}</span><span class="ch">›</span>`);
    out.push(num("volume", "🔊", "ความดัง", "", `${V.volume}%`));
    out.push(num("gapMs", "⏸", "เว้นระหว่างคำ", "1000 = 1 วินาที", `${V.gapMs}`));
    out.push(num("thinkMs", "🤔", "หยุดคิด", "ก่อนพูดนิสัย หลังนิสัยข้อ 2 ก่อน \"แต่\" และก่อนตะโกนชื่อบ้าน · 1000 = 1 วินาที", `${V.thinkMs}`));
    out.push(num("shoutM", "📣", "ประกาศชื่อบ้านได้ยินไกล", V.hall ? "เก้าอี้อยู่ในขอบเขตห้องโถงใหญ่ (เมนูห้องโถงใหญ่) = ได้ยินทั้งห้อง · ใช้ระยะนี้เมื่อเก้าอี้อยู่นอกกรอบ" : "วัดจากเก้าอี้หมวก ชั้นเดียวกัน · ประโยคยาวได้ยินแค่คนที่นั่ง", `${V.shoutM} ม.`));
    let g = "";
    for (const s of V.slots) {
      if (s.group !== g) { g = s.group; out.push(`<div class="sec h">${esc(g)}</div>`); }
      const right = `<div class="pd-acts">${s.sec ? `<button class="btn sm" data-pd="vplay1" data-v="${s.id}">▶ ฟัง</button>` : ""}<button class="btn sm${s.sec ? "" : " p"}" data-pd="vup" data-v="${s.id}" ${upLeft ? "disabled" : ""}>${s.sec ? "เปลี่ยน" : "⬆ อัปโหลด"}</button>${s.sec && !s.def ? `<button class="btn sm d" data-pd="vdel" data-v="${s.id}" data-name="${esc(s.text)}">ลบ</button>` : ""}</div>`;
      out.push(SX.row("", `<span class="ic">${s.sec ? "✓" : "○"}</span>`, `"${esc(s.text)}"`, `${s.id}.mp3 · ${s.sec ? secTh(s.sec) + (s.def ? " · เสียงเริ่มต้น" : "") : `<span class="pd-miss">ยังไม่มีเสียง</span>`}`, right, false));
    }
    return out.join("");
  }
  // ช่องเลือกไฟล์สร้างแยกจากหน้า (หน้าวาดใหม่ระหว่างเลือกไฟล์อยู่ได้) · ส่งทีละไฟล์
  function pickVoice(slot) {
    const f = document.createElement("input");
    f.type = "file"; f.accept = ".mp3,audio/mpeg"; f.multiple = !slot;
    f.onchange = () => sendVoice([...f.files], slot);
    f.click();
  }
  const readB64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => no(r.error); r.readAsDataURL(file); });
  async function sendVoice(files, slot) {
    if (!files.length || upLeft) return;
    upLeft = files.length;
    let sent = 0;
    for (const f of files) {
      SX.renderAll();
      if (f.size > 500 * 1024) SX.toast(`${f.name}: ไฟล์ใหญ่เกิน 500 KB`, false);
      else { try { act("voicePut", { slot: slot || "", name: f.name, b64: await readB64(f), quiet: files.length > 1 }); sent++; } catch { SX.toast(`${f.name}: อ่านไฟล์ไม่ได้`, false); } }
      upLeft--;
      await new Promise((r) => setTimeout(r, 400));   // เมนูรับคำสั่งได้จำกัดต่อวินาที
    }
    if (files.length > 1) SX.toast(`ส่งแล้ว ${sent} ไฟล์ ดูช่องที่ยังขาดด้านล่าง`);
    SX.renderAll();
  }
  function pickSay(k) {
    const list = k === "t1" || k === "t2" ? [["", "สุ่ม"], ...X.voice.traits] : [["", k === "tie" ? "ไม่เสมอ" : "สุ่ม"], ...HOUSES];
    SX.pickList({ t1: "นิสัยแรก", t2: "นิสัยที่สอง", house: "บ้านที่ได้", tie: "คะแนนเสมอกับบ้าน" }[k], list, VT[k], (v) => { VT[k] = v; SX.renderAll(); });
  }
  function askVoice(k) {
    const [t, h, lo, hi] = { volume: ["ความดัง", "ตัวเลข 0 ถึง 100", 0, 100], gapMs: ["เว้นระหว่างคำ", "ตัวเลข 0 ถึง 2000 (1000 = 1 วินาที)", 0, 2000], thinkMs: ["หยุดคิด", "ตัวเลข 0 ถึง 4000 (1000 = 1 วินาที)", 0, 4000], shoutM: ["ประกาศชื่อบ้านได้ยินไกล", "ตัวเลข 5 ถึง 200 เมตร", 5, 200] }[k];
    const cur = String(X.voice[k]);
    SX.askText(t, h, cur, (v) => { const n = Number(v); if (v === "" || !Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo} ถึง ${hi}`, false); return false; } act("voiceSet", { k, v: n }); }, { value: cur, ok: "บันทึก" });
  }
  function resTab() {
    const c = X.counts || {};
    const out = [status()];
    out.push(`<div class="pd-houses">${HOUSES.map(([h, th]) => `<div class="pd-h pd-${h}"><small>${th}</small><b>${Number(c[h]) || 0}</b><small>ยังเล่นอยู่</small></div>`).join("")}</div>`);
    const q = X.queue || [];
    out.push(`<div class="sec h">🪑 พิธีตอนนี้</div>`);
    out.push(`<div class="pd-tip">${X.now ? `${X.now.stage === "test" ? "แอดมินกำลังลองพิธี" : X.now.stage === "turn" ? "ถึงคิวของ" : X.now.stage === "sit" ? "ประกาศบ้านแล้ว" : "หมวกกำลังพิจารณา"} <b>${esc(X.now.name)}</b>${X.now.sub ? ` (${esc(X.now.sub)})` : ""}` : "ไม่มีใครอยู่ในพิธี"} · รอคิว ${q.length} คน${q.length ? `: ${q.map(esc).join(", ")}` : ""} · กำลังทำแบบทดสอบ ${Number(X.testing) || 0} คน</div>`);
    // v0.3.32 เอาออกจากคิว (ต้องลงทะเบียนใหม่)
    if (P("reset")) for (const w of X.queueList || []) out.push(SX.row("", `<span class="ic">${w.turn ? "🪑" : "⏳"}</span>`, who(w) + sub2(w), w.turn ? "ถึงคิวอยู่" : "รอคิว", `<div class="pd-acts"><button class="btn sm d" data-pd="qleave" data-key="${esc(w.key)}" data-name="${esc(w.name)}">ออกจากคิว</button></div>`, false));
    // v0.3.36 คนที่กำลังทำแบบทดสอบ / รวมกลุ่ม (ยังไม่เข้าคิว)
    for (const w of X.testingList || []) out.push(SX.row("", `<span class="ic">📝</span>`, who(w) + (w.online ? "" : " (ออฟไลน์)") + sub2(w), esc(w.note), P("reset") ? `<div class="pd-acts"><button class="btn sm d" data-pd="tcancel" data-key="${esc(w.key)}" data-name="${esc(w.name)}">ยกเลิก</button></div>` : "", false));
    const all = X.records || [], f = find.trim().toLowerCase();
    // v0.10.0 คนออนไลน์ที่ยังไม่มีบ้าน: ให้บ้านได้เลย ไม่ต้องคัดสรร
    const none = X.noHouse || [], noneF = f ? none.filter((w) => `${w.name || ""} ${w.acc || ""} ${w.sub || ""}`.toLowerCase().includes(f)) : none;
    out.push(`<div class="rw"><input id="pd-find" class="in" style="flex:1" maxlength="40" placeholder="ค้นชื่อ Discord หรือบ้าน" value="${esc(find)}" /></div>`);
    out.push(`<div class="sec h">ยังไม่มีบ้าน (ออนไลน์ ${none.length} คน)</div>`);
    out.push(noneF.map((w) => SX.row("", `<span class="ic">🎓</span>`, `${who(w)} <span class="pd-mu">[${esc(w.id)}]</span>${sub2(w)}`, esc(w.note), P("reset") && !w.busy ? `<div class="pd-acts"><button class="btn sm" data-pd="give" data-key="${esc(w.key)}" data-name="${esc(w.name)}">ให้บ้าน</button></div>` : "", false)).join("") || `<div class="empty">${none.length ? "ไม่พบ" : "ทุกคนที่ออนไลน์มีบ้านแล้ว"}</div>`);
    const list = f ? all.filter((r) => `${r.name || ""} ${r.acc || ""} ${r.sub || ""}`.toLowerCase().includes(f) || String(r.houseTh || "").includes(f) || String(r.house || "").toLowerCase().includes(f)) : all;
    out.push(`<div class="sec"><span class="grow">คัดสรรแล้ว ${Number(X.total) || 0} คน${all.length < (Number(X.total) || 0) ? ` (แสดง ${all.length} คนล่าสุด)` : ""}</span><button class="btn sm" data-pd="refresh">↻ รีเฟรช</button></div>`);
    out.push(list.map((r) => {
      const sc = r.scores ? HOUSES.map(([h]) => `${h[0]}${Number(r.scores[h]) || 0}`).join(" ") : "";
      const right = `<div class="pd-acts"><span class="pd-badge ${esc(r.house)}">${esc(r.houseTh)}</span>${P("outfit") ? `<button class="btn sm" data-pd="rewear" data-key="${esc(r.key)}" data-name="${esc(r.name)}">ใส่ชุดบ้านใหม่</button>` : ""}${P("reset") ? `<button class="btn sm" data-pd="move" data-key="${esc(r.key)}" data-name="${esc(r.name)}" data-v="${esc(r.house)}">ย้ายบ้าน</button><button class="btn sm d" data-pd="reset" data-key="${esc(r.key)}" data-name="${esc(r.name)}">ล้างผล</button>` : ""}</div>`;
      return SX.row("", `<span class="ic">🧙</span>`, `${who(r)}${r.id ? ` <span class="pd-mu">ออนไลน์ [${esc(r.id)}]</span>` : ""}${sub2(r)}`, `${when(r.at)} · ${r.given ? "แอดมินให้บ้าน" : `คะแนน ${sc}${r.tied ? " · คะแนนเสมอ" : ""}`}`, right, false);
    }).join("") || `<div class="empty">${f ? "ไม่พบ" : "ยังไม่มีใครผ่านการคัดสรร"}</div>`);
    return out.join("");
  }
  // v0.3.22 ชุดประจำบ้าน: เลือกบ้าน (หรือ ไม่มีบ้าน) · ชาย/หญิง · ช่องละหนึ่งชิ้น
  function fitTab(inFit) {
    const sets = X.outfitSets || [], slots = X.outfitSlots || [], cur = (((X.outfits || {})[oSet] || {})[oG]) || {}, lists = X.gearList || null;
    const q = oFind.trim().toLowerCase(), label = X.gearAll ? "เลือกจากชุดทั้งหมดของเกม" : "เลือกจากชุดที่คุณมี";
    const out = [];
    out.push(`<div class="pd-tip">หมวกประกาศบ้านแล้ว ตั้งบ้านในเกมให้ แล้วใส่ชุดนักเรียน (เกมเปลี่ยนสีตามบ้านเอง) · ล้างผลคัดสรรแล้ว ล้างบ้าน ถอดชุดนักเรียนคืน แล้วใส่ชุด "ไม่มีบ้าน" · ช่องที่ว่าง = ไม่เปลี่ยนช่องนั้น</div>`);
    if (!inFit) out.push(`<div class="tabs">${sets.map(([k, th]) => `<button class="${oSet === k ? "on" : ""}" data-pd="oset" data-v="${esc(k)}">${esc(th)}</button>`).join("")}</div>`);
    // v0.3.28 ดูสีบ้าน: ตัวแอดมินเปลี่ยนบ้านชั่วคราว เกมเปลี่ยนสีชุดนักเรียนให้ · ขยายกลับ/ปิดเมนู = คืนบ้านเดิม
    const colors = X.colorHouses || [];
    if (colors.length) out.push(`<div class="sec"><span class="grow">ดูสีบ้าน</span></div><div class="tabs">${colors.map(([k, th]) => `<button class="${oColor === k ? "on" : ""}" data-pd="ocolor" data-v="${esc(k)}">${esc(th)}</button>`).join("")}</div>`);
    if (!inFit) out.push(`<div class="tabs">${[["M", "👦 ชาย"], ["F", "👧 หญิง"]].map(([k, l]) => `<button class="${oG === k ? "on" : ""}" data-pd="og" data-v="${k}">${l}</button>`).join("")}</div>`);
    // v0.3.31 เกมสลับร่างไม่ได้: ลองได้แค่ชุดของเพศตัวเอง
    if (X.myG && oG !== X.myG) { const me = X.myG === "F" ? "หญิง" : "ชาย", ot = oG === "F" ? "หญิง" : "ชาย"; out.push(`<div class="pd-tip off">ตัวละครของคุณเป็น${me} ชุด${ot}จะไม่ขึ้นบนตัวคุณ (เกมสลับร่างไม่ได้) ตั้งรหัสได้ แต่ถ้าจะดูต้องใช้ตัวละคร${ot}ลอง</div>`); }
    const dr = drafts();
    if (dr.length) out.push(`<div class="pd-tip off">ยังไม่บันทึก ${dr.length} ช่อง <button class="btn sm p" data-pd="osave">💾 บันทึก</button> <button class="btn sm" data-pd="odiscard">ยกเลิก</button></div>`);
    if (lists) out.push(`<div class="rw"><input id="pd-ofind" class="in" style="flex:1" maxlength="40" placeholder="ค้นรหัสชุด เช่น Gryf, Huff, Raven, Slyth, Basic" value="${esc(oFind)}" /></div>`);
    out.push(`<div class="sec"><span class="grow">ช่องชุด</span>${X.gearAll ? "" : `<button class="btn sm" data-pd="olist">📥 ดึงรหัสชุดที่ฉันมี</button>`}<button class="btn sm p" data-pd="otry">👕 ลองใส่ชุดนี้</button>${dock ? `<button class="btn sm" data-pd="oturn" data-v="-45" title="หมุนซ้าย">⟲</button><button class="btn sm" data-pd="oturn" data-v="45" title="หมุนขวา">⟳</button>` : ""}<button class="btn sm" data-pd="odock">${dock ? "⤢ ขยายกลับ" : "⇥ หดไปทางขวา"}</button></div>`);
    const nHid = (((X.gearHidden || {})[oG]) || []).length;
    if (nHid) out.push(`<div class="pd-tip off">ซ่อนชุดที่ใส่แล้วไม่ขึ้นไว้ ${nHid} ชิ้น (รายการ${oG === "F" ? "หญิง" : "ชาย"}) <button class="btn sm" data-pd="ounhide">คืนทั้งหมด</button></div>`);
    for (const [slot, th, icon] of slots) {
      const id = shownOf(slot), dirty = isDraft(slot);
      const all = (lists && lists[slot]) || [], hit = gearFor(slot);
      // v0.3.24 ใช้หน้าต่างเลือกของเมนู ADMIN แทน <select> (ลิสต์แบบเลื่อนลงเปิดในหน้าจอเกมไม่ได้)
      const opts = all.length ? `<button class="btn sm" data-pd="opick" data-v="${slot}" ${hit.length ? "" : "disabled"}>📋 ${hit.length ? `${label} (${hit.length})` : "ไม่พบตามคำค้น"}</button>` : "";
      const hide = dirty && id ? `<button class="btn sm" data-pd="ohide" data-v="${slot}" title="ใส่แล้วมองไม่เห็น">🙈 ซ่อนชิ้นนี้</button>` : "";
      const right = `<div class="pd-acts">${opts}${hide}${id ? `<button class="btn sm d" data-pd="oclr" data-v="${slot}">ลบ</button>` : ""}<button class="btn sm" data-pd="oedit" data-v="${slot}">✏️ ใส่รหัส</button></div>`;
      out.push(SX.row("", `<span class="ic">${icon}</span>`, th, `${id ? esc(id) : `<span class="pd-mu">ว่าง</span>`}${dirty ? ` <span class="pd-mu">· ยังไม่บันทึก</span>` : ""}`, right, false));
    }
    return out.join("");
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="pdg">${tabs()}${tab === "res" ? resTab() : tab === "voice" ? voiceTab() : tab === "fit" ? fitTab() : setTab()}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-pd]");
    if (!el || el.disabled) return !!e.target.closest(".pdg") && !e.target.closest("input");
    const d = el.dataset, a = d.pd;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "refresh") { SX.get(ID); return true; }
    if (a === "point") { act("setPoint", { which: d.v }); return true; }
    if (a === "clear") { SX.askText(d.v === "hat" ? "ลบเก้าอี้หมวก" : "ลบจุดนี้", d.v === "register" ? "ลบแล้วผู้เล่นลงทะเบียนได้ทุกที่" : d.v === "start" ? "ลบแล้วผู้เล่นเดินจากที่ที่ยืนอยู่ตอนถึงคิว" : "ลบแล้วผู้เล่นกดปุ่มพร้อมแล้วแทนการเดินไปนั่ง เก้าอี้ในฉากหายไปด้วย", null, () => act("clearPoint", { which: d.v }), { ok: "ลบ", danger: true }); return true; }
    if (a === "force") { act("forceOpen", { on: !X.forceOpen }); return true; }
    if (a === "radius") { SX.askText("ระยะรอบจุด", "ตัวเลข 1 ถึง 200 เมตร", String(X.radiusM), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 1 || n > 200) { SX.toast("ต้องเป็นตัวเลข 1 ถึง 200", false); return false; } act("radius", { m: n }); }, { value: String(X.radiusM), ok: "บันทึก" }); return true; }
    if (a === "turnSec") { SX.askText("เวลาให้กดพร้อมแล้ว", "ตัวเลข 10 ถึง 600 วินาที", String(X.turnSec), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 10 || n > 600) { SX.toast("ต้องเป็นตัวเลข 10 ถึง 600", false); return false; } act("turnSec", { sec: n }); }, { value: String(X.turnSec), ok: "บันทึก" }); return true; }
    if (a === "sitSec") { SX.askText("เวลานั่งเก้าอี้หมวก", "ตัวเลข 3 ถึง 120 วินาที", String(X.sitSec), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 3 || n > 120) { SX.toast("ต้องเป็นตัวเลข 3 ถึง 120", false); return false; } act("sitSec", { sec: n }); }, { value: String(X.sitSec), ok: "บันทึก" }); return true; }
    if (a === "tryRite") { act("tryRite", {}); return true; }
    if (a === "tune") { act("tune", { mode: d.v === "hat" ? "hat" : "chair", place: d.v === "place" }); return true; }
    if (a === "vup") { pickVoice(d.v || ""); return true; }
    if (a === "vload") { act("voiceLoad", {}); return true; }
    if (a === "vpick") { pickSay(d.v); return true; }
    if (a === "vplay") { act("voicePlay", VT); return true; }
    if (a === "vplay1") { act("voicePlay", { slot: d.v }); return true; }
    if (a === "vset") { askVoice(d.v); return true; }
    if (a === "vdel") { SX.askText("ลบเสียง", `ลบเสียง "${d.name}" ที่อัปโหลดไว้ แล้วกลับไปใช้เสียงเริ่มต้น`, null, () => act("voiceDel", { slot: d.v }), { ok: "ลบ", danger: true }); return true; }
    if (a === "move") { SX.pickList(`ย้าย ${d.name} ไปบ้าน`, HOUSES, d.v, (v) => { if (v !== d.v) act("move", { key: d.key, house: v }); }); return true; }
    if (a === "give") { SX.pickList(`ให้ ${d.name} อยู่บ้าน (ไม่ต้องคัดสรร)`, HOUSES, "", (v) => act("give", { key: d.key, house: v })); return true; }
    if (a === "hours") {
      SX.askText("ช่วงเวลาเปิดรับ (เวลาในเกม)", "พิมพ์แบบ 17:00-19:00", `${X.from}-${X.to}`, (v) => {
        const m = /^\s*(\d{1,2}[:.]\d{2})\s*(?:-|ถึง)\s*(\d{1,2}[:.]\d{2})\s*$/.exec(v);
        if (!m) { SX.toast("พิมพ์แบบ 17:00-19:00", false); return false; }
        act("hours", { from: m[1], to: m[2] });
      }, { value: `${X.from}-${X.to}`, max: 20, ok: "บันทึก" });
      return true;
    }
    if (a === "oset") { oSet = d.v; SX.renderAll(); return true; }
    if (a === "og") { oG = d.v; SX.renderAll(); return true; }   // v0.3.29 แค่เลือกว่าตั้งชุดของเพศไหน (เกมสลับเพศไม่ได้)
    if (a === "ounhide") { act("gearUnhide", { g: oG }); return true; }
    if (a === "ocolor") { oColor = d.v; if (!dock) setDock(true); else act("fitView", { house: oColor }); SX.renderAll(); return true; }
    if (a === "oturn") { act("fitView", { turn: Number(d.v) || 0 }); return true; }
    if (a === "olist") { act("outfitList", {}); return true; }
    if (a === "otry") { setDock(true); act("outfitTry", { set: oSet, g: oG }); SX.renderAll(); return true; }
    if (a === "odock") { setDock(!dock); SX.renderAll(); return true; }
    if (a === "opick") {
      const slot = d.v, q = oFind.trim(), hit = gearFor(slot).slice(0, 500);
      const cur = shownOf(slot);
      SX.pickList(`เลือก${(X.outfitSlots || []).filter((s) => s[0] === slot).map((s) => s[1])[0] || "ชุด"}${q ? ` (ค้น "${q}")` : ""} · ↑↓ ลองใส่ · ←→ หมุน · Delete ซ่อนชิ้นที่มองไม่เห็น · Esc คืนชิ้นเดิม`, hit.map((x) => [x, x]), cur, (v) => { pk = null; pickGear(slot, v); });
      pk = { slot, i: Math.max(-1, hit.indexOf(cur)), orig: cur, tried: "", timer: 0 };
      if (pk.i >= 0) pkMark(pkOps());
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      return true;
    }
    if (a === "oclr") { tryGear(d.v, ""); return true; }
    if (a === "osave") { const dr = drafts(); for (const [slot, id] of dr) { act("outfitSet", { set: oSet, g: oG, slot, id }); delete draft[dk(slot)]; } SX.toast(`บันทึก ${dr.length} ช่องแล้ว`); SX.renderAll(); return true; }
    if (a === "odiscard") { for (const [slot] of drafts()) undraft(slot); SX.renderAll(); return true; }
    if (a === "ohide") { const id = shownOf(d.v); if (id) act("gearHide", { id }); undraft(d.v); SX.renderAll(); return true; }
    if (a === "oedit") {
      const cur = shownOf(d.v);
      SX.askText("ใส่รหัสชุด", "เช่น Outfit_001_Basic (ต้องขึ้นต้นด้วยชื่อช่องนี้)", cur, (v) => { delete draft[dk(d.v)]; act("outfitSet", { set: oSet, g: oG, slot: d.v, id: String(v || "").trim() }); }, { value: cur, max: 100, ok: "บันทึก" });
      return true;
    }
    if (a === "qleave") { act("leaveQueue", { key: d.key }); return true; }
    if (a === "rewear") { act("rewear", { key: d.key }); return true; }   // v0.12.5
    if (a === "tcancel") { SX.askText("ยกเลิกการลงทะเบียน", `ยกเลิกแบบทดสอบของ ${d.name} ต้องลงทะเบียนใหม่ ถ้าอยู่ในกลุ่ม คนที่เหลือในกลุ่มจะได้รับแจ้ง`, null, () => act("cancelTest", { key: d.key }), { ok: "ยกเลิก", danger: true }); return true; }
    if (a === "reset") { SX.askText("ล้างผลคัดสรร", `ล้างผลของ ${d.name} คนนี้จะไม่มีบ้าน และลงทะเบียนคัดสรรใหม่ได้`, null, () => act("reset", { key: d.key }), { ok: "ล้างผล", danger: true }); return true; }
    return true;
  }
  function input(e) {
    if (e.target && e.target.id === "pd-find") { find = e.target.value; const cp = e.target.selectionStart; SX.renderAll(); caretEnd("pd-find", cp); return true; }
    if (e.target && e.target.id === "pd-ofind") { oFind = e.target.value; const cp = e.target.selectionStart; SX.renderAll(); caretEnd("pd-ofind", cp); return true; }
    const slot = e.target && e.target.dataset && e.target.dataset.pdslot;
    if (slot && e.target.value) { pickGear(slot, e.target.value); return true; }
    return false;
  }
  if (FIT) FIT.dorm = {
    ok: () => P("outfit"), ready: () => !!X, myG: () => (X && X.myG) || "M", click, input,
    render(set, g) { oSet = set; oG = g; return `<div class="pdg">${fitTab(true)}</div>`; },
  };
  SX.registerPage(ID, { render, click, input, data(d) { if (!X && d && (d.myG === "F" || d.myG === "M")) oG = d.myG; X = d; return true; } });
})();
