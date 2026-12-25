// =====================================================================
// Portkey_Fishing v1.11.2: หน้า 🎣 ตกปลา ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 🏪 ร้าน (ร้านขายเหยื่อ / ร้านรับซื้อปลา) · 💰 ราคา (เหยื่อ / ปลา) · 📍 จุดตกปลา · ⏱ เวลา (v1.5.0: เวลารอ/มินิเกม ปลาเด้ง ล็อกขา)
// =====================================================================
(() => {
  const ID = "fishing";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "shop", open = "";
  let lsel = "", lcat = ""; // v1.11.1 กล่องผูกไอเท็มของเหยื่อที่เปิดอยู่ · หมวดที่เลือก
  const dm = (d) => (d == null ? "คนละแผนที่" : `${d < 10 ? d.toFixed(1) : Math.round(d)} ม.`);
  const TYPE_IC = { bait: "🪱", fish: "🐟", both: "🎣" };
  const typeName = (k) => { const t = (X.types || []).find(([x]) => x === k); return t ? t[1] : k; };
  const stallName = (k) => { const t = (X.stalls || []).find(([x]) => x === k); return t ? t[1] : k; };
  const npcName = (k) => { const t = (X.npcs || []).find(([x]) => x === k); return t ? t[1] : k; };
  const pic = (img, icon) => `<span class="ic pf-ic">${esc(icon)}${img ? `<img class="pf-pic" src="${esc(img)}" alt="" onerror="this.remove()">` : ""}</span>`;
  const askNum = (title, cur, unit, lo, hi, fn) => SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });

  // v1.12.0 สร้าง ย้าย ลบร้าน อยู่ที่หน้า 🏪 ร้านค้า (Portkey_Shop 1.7.0+) · หน้านี้เหลือราคา และรายละเอียดของแต่ละร้าน
  const center = () => !!(SX.shopCenter && SX.sees && SX.sees("shop"));
  function takeOpen() {
    const w = SX.openShop;
    if (w && w.ext === ID && X.shops.some((s) => s.id === w.id)) { open = w.id; tab = "shop"; SX.openShop = null; }
    if (center() && tab === "shop" && !X.shops.some((s) => s.id === open)) { open = ""; tab = "price"; }
  }
  const rangeRow = () => SX.row(`data-pf="range"`, `<span class="ic">📏</span>`, "ระยะกด E ที่ร้าน", `${X.shopRangeM} ม.`, `<span class="ch">›</span>`);
  function tabs() {
    const T = [["shop", "🏪 ร้าน"], ["price", "💰 ราคา"], ["spot", "📍 จุดตกปลา"], ["time", "⏱ เวลา"]];
    return `${SX.links ? SX.links([["shop", "🏪 ไปหน้าร้านค้า"]]) : ""}<div class="tabs">${T.filter(([k]) => k !== "shop" || !center()).map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pf="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function warns() {
    return [!X.bag ? "ไม่พบ Portkey_Bag · ซื้อขายไม่ได้" : "", !X.npcApi ? "เซิร์ฟไม่มีคำสั่งสร้าง NPC (Character) · ร้านไม่มีคนขาย แต่ยังกด E ได้" : "", !X.objApi ? "เซิร์ฟไม่มีคำสั่งวางของ (WorldObject) · ร้านไม่มีแผง" : ""]
      .filter(Boolean).map((w) => `<div class="pf-warn">⚠️ ${esc(w)}</div>`).join("");
  }
  // ---------------- 🏪 ร้าน ----------------
  function shopTab() {
    if (open) { const sh = X.shops.find((s) => s.id === open); if (sh) return shopDetail(sh); open = ""; }
    const rows = X.shops.map((s) => SX.row(`data-pf="open" data-id="${esc(s.id)}"`, `<span class="ic">${TYPE_IC[s.type] || "🎣"}</span>`,
      `${esc(s.name)} <span class="pf-bp">${esc(typeName(s.type))}</span>`,
      `${esc(npcName(s.npc))} · ${esc(stallName(s.stall.style))} · ${dm(s.d)}${s.status && s.status.npc !== "ok" ? ` · ⚠️ NPC ${esc(s.status.npc)}` : ""}`, `<span class="ch">›</span>`)).join("");
    return `${warns()}<div class="pf-tip">ไปยืนตรงที่จะให้คนขายยืน <b>หันหน้าไปทางที่ลูกค้าจะเดินมา</b> แล้วกดปุ่มด้านล่าง · แผงร้านขึ้นตรงหน้า NPC · ผู้เล่นเดินใกล้แล้วกด <b>E</b> เปิดร้าน</div>
      <div class="pf-chips"><span class="pf-chip on" data-pf="add" data-v="bait">＋ 🪱 ร้านขายเหยื่อ</span><span class="pf-chip on gold" data-pf="add" data-v="fish">＋ 🐟 ร้านรับซื้อปลา</span><span class="pf-chip on" data-pf="add" data-v="both">＋ 🎣 ร้านรวม</span></div>
      ${rows || `<div class="empty">ยังไม่มีร้าน · ผู้เล่นยังซื้อเหยื่อ / ขายปลาไม่ได้</div>`}
      <div class="sec h">⚙️ ตั้งค่า</div>
      ${rangeRow()}`;
  }
  function shopDetail(s) {
    const st = s.status || {};
    const nudge = (k, v, l) => `<button class="btn sm" data-pf="nudge" data-k="${k}" data-v="${v}">${l}</button>`;
    return `<div class="pf-head"><button class="btn sm" data-pf="back">‹ ทั้งหมด</button><b>${TYPE_IC[s.type] || "🎣"} ${esc(s.name)}</b><button class="btn sm" data-pf="go">📍 วาร์ป</button><button class="btn sm d" data-pf="del">🗑</button></div>
      <div class="pf-tip">NPC: ${st.npc === "ok" ? "✅ ขึ้นแล้ว" : `⚠️ ${esc(st.npc || "?")}`} · แผง: ${st.stall === "ok" ? "✅ ขึ้นแล้ว" : st.stall === "off" ? "ไม่มี" : `⚠️ ${esc(st.stall || "?")}`} · ห่าง ${dm(s.d)}</div>
      ${SX.row(`data-pf="name"`, `<span class="ic">✏️</span>`, "ชื่อร้าน", esc(s.name), `<span class="ch">›</span>`)}
      ${SX.row(`data-pf="type"`, `<span class="ic">${TYPE_IC[s.type]}</span>`, "ประเภทร้าน", esc(typeName(s.type)), `<span class="ch">›</span>`)}
      ${SX.row(`data-pf="npc"`, `<span class="ic">🧙</span>`, "คนขาย (NPC)", esc(npcName(s.npc)), `<span class="ch">›</span>`)}
      ${SX.row(`data-pf="style"`, `<span class="ic">⛺</span>`, "แผงร้าน (ของในเกม)", esc(stallName(s.stall.style)), `<span class="ch">›</span>`)}
      ${SX.row("", `<span class="ic">🎣</span>`, "คันเบ็ดพิงข้างแผง", s.stall.pole ? "มี" : "ไม่มี", SX.sw(s.stall.pole, `data-pf="pole"`), false)}
      ${SX.row(`data-pf="move"`, `<span class="ic">📍</span>`, "ย้ายร้านมาตรงที่ฉันยืน", "NPC ยืนตรงนี้ หันตามที่คุณหัน", `<span class="ch">›</span>`)}
      <div class="sec h">⛺ ขยับแผง (ถ้าแผงลอย จม หรือหันผิดทาง)</div>
      <div class="pf-tip">ตอนนี้: หมุน ${s.stall.yaw}° · หน้า/หลัง ${s.stall.fwd} ซม. · ซ้าย/ขวา ${s.stall.side} ซม. · สูง/ต่ำ ${s.stall.z} ซม.</div>
      <div class="pf-nudge"><span>หมุน</span>${nudge("yaw", -90, "↺ 90°")}${nudge("yaw", -15, "↺ 15°")}${nudge("yaw", 15, "↻ 15°")}${nudge("yaw", 90, "↻ 90°")}</div>
      <div class="pf-nudge"><span>หน้า/หลัง</span>${nudge("fwd", -50, "◀ 50")}${nudge("fwd", -10, "◀ 10")}${nudge("fwd", 10, "10 ▶")}${nudge("fwd", 50, "50 ▶")}</div>
      <div class="pf-nudge"><span>ซ้าย/ขวา</span>${nudge("side", -50, "◀ 50")}${nudge("side", -10, "◀ 10")}${nudge("side", 10, "10 ▶")}${nudge("side", 50, "50 ▶")}</div>
      <div class="pf-nudge"><span>สูง/ต่ำ</span>${nudge("z", -20, "▼ 20")}${nudge("z", -5, "▼ 5")}${nudge("z", 5, "▲ 5")}${nudge("z", 20, "▲ 20")}</div>
      <div class="pf-chips"><span class="pf-chip" data-pf="reset">↩ ตำแหน่งแผงเริ่มต้น</span><span class="pf-chip" data-pf="respawn">🔄 สร้าง NPC + แผงใหม่</span></div>`;
  }
  // ---------------- 💰 ราคา ----------------
  function priceTab() {
    // v1.11.0 แต่ละเหยื่อ: 🔗 ผูกไอเท็มในกระเป๋า · สวิตช์เปิด/ปิดขายที่ร้าน · กดแถว = ตั้งราคา
    // v1.11.2 ผูกแล้ว ชื่อแถวเป็นชื่อไอเท็มที่เลือก · บรรทัดล่างบอกว่าแทนเหยื่อเดิมตัวไหน
    const linkTx = (b) => (b.link ? `🔗 แทน${esc(b.label)}${b.linkGone ? " · ⚠️ ไม่เจอไอเท็มนี้ในกระเป๋า" : ""}` : "ยังไม่ผูก · ใช้เหยื่อเดิม");
    const baits = X.baits.map((b) => (b.id === lsel ? (r) => r + linkBox(b) : (r) => r)(SX.row(`data-pf="bprice" data-id="${esc(b.id)}"`, b.link && b.linkImage ? pic(b.linkImage, b.linkIcon || b.icon) : pic(b.image, b.icon), `${esc(b.link ? b.linkLabel : b.label)}${b.off ? ' <span class="pf-bp">ปิดขาย</span>' : ""}`, `${esc(b.note)}<br>${linkTx(b)}`,
      `<button class="btn sm${b.id === lsel ? " p" : ""}" data-pf="blink" data-id="${esc(b.id)}" title="ผูกกับไอเท็มในกระเป๋า">🔗 ไอเท็ม</button>${SX.sw(!b.off, `data-pf="boff" data-id="${esc(b.id)}"`)}<b class="pf-price">${b.price}</b><span class="ch">›</span>`))).join("");
    const TN = { common: "ธรรมดา", rare: "หายาก", legend: "ตำนาน" };
    const fish = X.fish.map((f) => SX.row(`data-pf="fprice" data-id="${esc(f.id)}"`, pic(f.image, f.icon), `${esc(f.label)} <span class="pf-bp ${esc(f.tier)}">${TN[f.tier] || ""}</span>`, `แช่แข็ง ${Math.round(f.price * 1.2)} · ย่าง ${Math.round(f.price * 1.5)} · ไหม้ ${Math.round(f.price * 0.5)}`, `${f.model ? `<button class="btn sm" data-pf="fmodel" data-id="${esc(f.id)}" title="โมเดลปลาในเกม (กดเพื่อเปลี่ยน แล้วปลาเด้งให้ดู)">🐟 แบบ ${esc(f.model)}</button>` : ""}<b class="pf-price">${f.price}</b><span class="ch">›</span>`)).join("");
    return `${warns()}<div class="sec h">🪱 ราคาเหยื่อที่ร้าน (${esc(X.currency)})</div><div class="pf-tip">🔗 ไอเท็ม = ให้เหยื่อแบบนี้ใช้ไอเท็มจากกระเป๋า (ร้านขายไอเท็มนั้น เหวี่ยงเบ็ดใช้ไอเท็มนั้น) · สวิตช์ = เปิด/ปิดขายที่ร้าน (ปิดแล้วคนที่มีอยู่ยังใช้ได้) · วัตถุดิบปรุงยาผูกไม่ได้</div>${baits}
      ${SX.row("", `<span class="ic">🚫</span>`, "ไม่มีเหยื่อ = เหวี่ยงเบ็ดไม่ได้", X.baitNeed ? "เปิด · ต้องซื้อเหยื่อก่อนตก" : "ปิด · ไม่มีเหยื่อก็ตกได้ (ไม่มีโบนัส)", SX.sw(X.baitNeed, `data-pf="need"`), false)}
      <div class="sec h">🐟 ราคารับซื้อปลา (ตัวละ · ${esc(X.currency)})</div><div class="pf-tip">ปุ่ม 🐟 แบบ A/B/C = โมเดลปลาของเกมที่ลอยจากน้ำและอยู่ในมือ · กดเพื่อเปลี่ยน แล้วปลาจะเด้งให้ดูตรงหน้า</div>${fish}${center() ? `<div class="sec h">⚙️ ร้าน</div>${rangeRow()}` : ""}`;
  }
  // ---------------- 📍 จุดตกปลา ----------------
  function spotTab() {
    const rows = X.spots.map((s) => `<div class="rw pf-row"><span class="ic">🎣</span><div class="t"><div class="a">${esc(s.name)}</div><div class="b">รัศมี ${s.r} ม.${s.custom ? "" : " (ค่ากลาง)"} · ${dm(s.d)} · ${s.faced ? "🧭 ตั้งทิศน้ำแล้ว" : "⚠️ ยังไม่ตั้งทิศน้ำ"}</div></div>
      <button class="btn sm" data-pf="sface" data-id="${esc(s.id)}" title="ตั้งทิศน้ำ = ทิศที่ฉันหัน">🧭</button><button class="btn sm" data-pf="sname" data-id="${esc(s.id)}">✎</button><button class="btn sm" data-pf="sr" data-id="${esc(s.id)}">📏</button><button class="btn sm" data-pf="sgo" data-id="${esc(s.id)}">📍</button><button class="btn sm d" data-pf="sdel" data-id="${esc(s.id)}">🗑</button></div>`).join("");
    return `<div class="pf-tip">ไปยืนริมน้ำ <b>หันหน้าเข้าน้ำ</b> แล้วกด ＋ · ผู้เล่นยืนในรัศมีแล้วร่ายเวทใส่น้ำ = เหวี่ยงเบ็ด ตัวละครจะหันเข้าน้ำเอง · จุดเก่า: ยืนหันเข้าน้ำแล้วกด 🧭</div>
      <div class="pf-chips"><span class="pf-chip on" data-pf="sadd">＋ จุดตกปลาตรงที่ฉันยืน</span></div>
      ${rows || `<div class="empty">ยังไม่มีจุดตกปลา</div>`}
      <div class="sec h">⚙️ ตั้งค่า</div>${SX.row(`data-pf="srad"`, `<span class="ic">📏</span>`, "รัศมีค่ากลาง", `${X.spotRadiusM} ม.`, `<span class="ch">›</span>`)}${X.hintFadeSec === undefined ? "" : SX.row(`data-pf="hfade"`, `<span class="ic">⏳</span>`, "ป้ายจุดตกปลาจางหายหลัง", X.hintFadeSec ? `${X.hintFadeSec} วิ` : "โชว์ตลอด", `<span class="ch">›</span>`)}`;
  }
  // ---------------- ⏱ เวลา (v1.5.0) ----------------
  function timeTab() {
    const T = X.timing || {}, P = T.pull || {}, L = T.leap || {};
    const row = (k, ic, a, b) => SX.row(`data-pf="tm" data-k="${k}"`, `<span class="ic">${ic}</span>`, a, b, `<span class="ch">›</span>`);
    const HD = T.hand || {};
    const hmove = (k, l) => `<div class="pf-nudge"><span>${l}</span>${[-10, -2, 2, 10].map((v) => `<button class="btn sm" data-pf="hnudge" data-k="${k}" data-v="${v}">${v > 0 ? "+" : ""}${v}</button>`).join("")}</div>`;
    const hturn = (k, l) => `<div class="pf-nudge"><span>${l} (${HD[k] || 0}°)</span>${[-90, -15, 15, 90].map((v) => `<button class="btn sm" data-pf="hnudge" data-k="${k}" data-v="${v}">${v > 0 ? "+" : ""}${v}°</button>`).join("")}</div>`;
    const turn = (k, l) => `<div class="pf-nudge"><span>${l} (${L[k] || 0}°)</span>${[-90, -15, 15, 90].map((v) => `<button class="btn sm" data-pf="lturn" data-k="${k}" data-v="${v}">${v > 0 ? "+" : ""}${v}°</button>`).join("")}</div>`;
    return `<div class="sec h">🦵 ตอนตกปลา</div>
      ${SX.row("", `<span class="ic">🔒</span>`, "ล็อกขาตอนตกปลา", T.lockLegs ? "เปิด · เหวี่ยงเบ็ดแล้วเดินไม่ได้ หันหน้าเข้าน้ำ กด X เลิก" : "ปิด · เดินได้ (เดินออกนอกจุด = เลิกตก)", SX.sw(T.lockLegs, `data-pf="lock"`), false)}
      <div class="pf-tip">ถ้าเปิดล็อกขาแล้วร่ายเวทดึงปลาไม่ได้ ให้ปิดตัวนี้</div>
      ${SX.row(`data-pf="wanim"`, `<span class="ic">🪄</span>`, "ท่าระหว่างรอปลา", esc(((T.waitStyles || []).find(([k]) => k === T.waitAnim) || [0, T.waitAnim || ""])[1]), `<span class="ch">›</span>`)}
      <div class="sec h">⏳ รอปลากินเหยื่อ</div>
      ${row("waitMin", "⏳", "รอน้อยสุด", `${T.waitMin} วิ`)}
      ${row("waitMax", "⌛", "รอนานสุด", `${T.waitMax} วิ`)}
      ${row("biteWindow", "⚡", "เวลาให้ร่ายตอนปลากินเหยื่อ", `${T.biteWindow} วิ`)}
      <div class="sec h">🎮 มินิเกมดึงปลา</div>
      <div class="pf-tip">เวลาด้านล่าง = ถ้าครอบปลาไว้ตลอดจะได้ปลาในกี่วิ · ปล่อยหลุดบ่อย = นานขึ้น</div>
      ${row("pull.common", "🐟", "ปลาธรรมดา", `${P.common} วิ`)}
      ${row("pull.rare", "✨", "ปลาหายาก", `${P.rare} วิ`)}
      ${row("pull.legend", "🌟", "ปลาตำนาน", `${P.legend} วิ`)}
      ${row("start", "📊", "แถบดึงขึ้นตอนเริ่ม", `${T.start}%`)}
      ${row("mgSecs", "⏰", "ให้เวลาสูงสุด (หมดเวลา = ปลาหลุด)", `${T.mgSecs} วิ`)}
      <div class="sec h">💧 น้ำในรางมินิเกม</div>
      ${SX.row("", `<span class="ic">🌊</span>`, "น้ำกระเพื่อม", (T.water || {}).on ? "เปิด · ทุกคนเห็นน้ำกระเพื่อมช้าๆ (คนที่เครื่องไม่แรงพิมพ์ /fishsway ปิดเฉพาะตัว)" : "ปิด · น้ำนิ่ง", SX.sw(!!(T.water || {}).on, `data-pf="won"`), false)}
      ${row("water.amp", "〰️", "แรงกระเพื่อม", `${(T.water || {}).amp}%`)}
      ${row("water.speed", "⏩", "เร็วกระเพื่อม", `${(T.water || {}).speed}%`)}
      <div class="sec h">🔊 เสียงตกปลา (ไฟล์จากคลังกลาง หน้า 🎬)</div>
      <div class="pf-tip">กดชื่อช่วงเพื่อเลือกเสียง · ▶ ฟังตัวอย่าง · 🔉 ปรับความดัง · เพิ่มไฟล์เสียงได้ที่คลังกลาง</div>
      ${SNDK.map(([k, ic, l]) => { const c = (T.sounds || {})[k] || {}; return `${SX.row(`data-pf="sfile" data-k="${k}"`, `<span class="ic">${ic}</span>`, l, c.file ? `${esc(sndName(c.file))} · ดัง ${c.vol}%` : "ไม่มีเสียง", `<span class="ch">›</span>`)}<div class="pf-chips"><span class="pf-chip on" data-pf="splay" data-k="${k}">▶ ฟัง</span><span class="pf-chip" data-pf="svol" data-k="${k}">🔉 ความดัง</span></div>`; }).join("")}
      <div class="sec h">🐟 ปลาเด้งขึ้นจากน้ำ</div>
      ${SX.row("", `<span class="ic">🪽</span>`, "ปลาลอยจากน้ำมาหาตัว", L.fly ? "เปิด · ปลาลอยโค้งมาถึงมือ" : "ปิด · น้ำกระเซ็นแล้วปลาโผล่ในมือเลย", SX.sw(L.fly, `data-pf="fly"`), false)}
      ${row("leap.secs", "🐢", "เวลาลอยจากน้ำถึงมือ", `${L.secs} วิ`)}
      ${row("leap.heightCm", "⤴️", "ความสูงที่ลอย", `${L.heightCm} ซม.`)}
      ${row("leap.hang", "⏸", "ค้างกลางอากาศ", `${L.hang}%`)}
      <div class="pf-tip">ปลาเอียงหรือนอนตะแคง: กดหมุนทีละนิด ปลาจะเด้งให้ดูตรงหน้าทุกครั้งที่กด</div>
      ${turn("roll", "ตะแคง")}${turn("pitch", "ก้ม/เงย")}${turn("yawOff", "หันซ้าย/ขวา")}
      <div class="pf-chips"><span class="pf-chip on" data-pf="ltest">🐟 ลองปลาเด้ง</span><span class="pf-chip" data-pf="lreset">↩ ค่าปลาเด้งเริ่มต้น</span></div>
      <div class="sec h">✋ ปลาในมือ (ท่าตกปลา Accio ของเกม)</div>
      ${SX.row("", `<span class="ic">✋</span>`, "ถือปลาในมือตอนได้ปลา", HD.on ? `เปิด · ถือ ${HD.secs} วิ แล้วเก็บ` : "ปิด", SX.sw(HD.on, `data-pf="hon"`), false)}
      ${row("hand.secs", "⏱", "ถือปลานานกี่วิ", `${HD.secs} วิ`)}
      ${row("hand.scale", "🔍", "ขนาดปลาในมือ", `×${HD.scale}`)}
      <div class="pf-tip">ปลาเลยมือหรือเอียง: กดขยับทีละนิด ปลาจะขึ้นในมือให้ดูทุกครั้งที่กด · ตอนนี้ ซ้ายขวา ${HD.x} · หน้าหลัง ${HD.y} · ขึ้นลง ${HD.z} ซม.</div>
      ${hmove("x", "ซ้าย/ขวา")}${hmove("y", "หน้า/หลัง")}${hmove("z", "ขึ้น/ลง")}
      ${hturn("roll", "ตะแคง")}${hturn("pitch", "ก้ม/เงย")}${hturn("yaw", "หันซ้าย/ขวา")}
      <div class="pf-chips"><span class="pf-chip on" data-pf="htest">✋ ลองปลาในมือ</span><span class="pf-chip" data-pf="hreset">↩ ค่าปลาในมือเริ่มต้น</span></div>`;
  }
  const SNDK = [["cast", "🎣", "เหวี่ยงเบ็ด"], ["bite", "🔔", "ปลากินเหยื่อ"], ["start", "🎮", "เริ่มมินิเกม"], ["loop", "🌊", "น้ำระหว่างดึง (วนเล่น)"], ["in", "🟢", "ปลาเข้าวง"], ["out", "🟠", "ปลาหลุดวง"], ["leap", "🐟", "ปลาโดดขึ้นน้ำ"], ["win", "✨", "ได้ปลา"], ["lose", "💨", "ปลาหนีไป"]];
  const sndName = (f) => { const x = ((X && X.timing && X.timing.soundFiles) || []).find((v) => v.file === f); return x ? x.name : f; };
  let sndPrev = null;
  function sndPlay(k) {
    const c = ((X.timing || {}).sounds || {})[k];
    if (!c || !c.file) return SX.toast ? SX.toast("ช่วงนี้ยังไม่มีเสียง") : null;
    try { if (sndPrev) sndPrev.pause(); sndPrev = new Audio(`/Portkey_Effects/ui/sounds/${encodeURIComponent(c.file)}`); sndPrev.volume = Math.max(0, Math.min(1, c.vol / 100)); const pr = sndPrev.play(); if (pr && pr.catch) pr.catch(() => {}); if (k === "loop") { const a = sndPrev; setTimeout(() => a.pause(), 4000); } } catch { /* ไม่เป็นไร */ }
  }
  const TM = {
    waitMin: ["รอปลาน้อยสุด", "วินาที", 1, 600], waitMax: ["รอปลานานสุด", "วินาที", 1, 600], biteWindow: ["เวลาให้ร่ายตอนปลากินเหยื่อ", "วินาที", 0.5, 30],
    "pull.common": ["ปลาธรรมดา: ดึงกี่วิ", "วินาที", 1, 120], "pull.rare": ["ปลาหายาก: ดึงกี่วิ", "วินาที", 1, 120], "pull.legend": ["ปลาตำนาน: ดึงกี่วิ", "วินาที", 1, 120],
    start: ["แถบดึงขึ้นตอนเริ่ม", "%", 5, 95], mgSecs: ["ให้เวลามินิเกมสูงสุด", "วินาที", 3, 120],
    "water.amp": ["แรงกระเพื่อมของน้ำ (100 = ปกติ)", "%", 20, 250], "water.speed": ["เร็วกระเพื่อมของน้ำ (100 = ปกติ)", "%", 20, 250], "leap.secs": ["เวลาปลาลอยจากน้ำถึงมือ", "วินาที", 0.3, 8], "hand.secs": ["ถือปลานานกี่วิ", "วินาที", 0.5, 15], "hand.scale": ["ขนาดปลาในมือ", "เท่า", 0.1, 10], "leap.heightCm": ["ความสูงที่ปลาลอย", "ซม.", 0, 2000], "leap.hang": ["ค้างกลางอากาศ", "% (0 = ไม่ค้าง)", 0, 95],
  };
  function curOf(k) { const T = X.timing || {}; const [a, b] = k.split("."); return b ? (T[a] || {})[b] : T[a]; }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    takeOpen();
    return `<div class="pf">${tabs()}${tab === "price" ? priceTab() : tab === "spot" ? spotTab() : tab === "time" ? timeTab() : shopTab()}</div>`;
  }
  // v1.11.1 กล่องผูกไอเท็ม (แบบหน้าปรุงยา): ปุ่มหมวด + ดรอปดาวน์พิมพ์ค้นได้ · เลือก = ผูกทันที
  const catName = (id) => { const c = (X.bagCats || []).find((x) => x[0] === id); return c ? `${c[2] || "📁"} ${c[1]}` : id === "other" ? "📦 อื่น ๆ" : id; };
  const itemCats = () => { const ids = [...new Set((X.bagItems || []).map((x) => x[4]))], order = (X.bagCats || []).map((c) => c[0]); return ids.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999)); };
  function linkBox(b) {
    const L = X.bagItems || [];
    if (!L.length) return `<div class="pf-tip">${X.bag ? "ไม่มีไอเท็มในกระเป๋าที่ผูกได้" : "ไม่พบระบบกระเป๋า (Portkey_Bag)"}</div>`;
    const cats = itemCats(), cat = cats.includes(lcat) ? lcat : "";
    const opt = (x) => `<option value="${esc(x[0])}"${x[0] === b.link ? " selected" : ""}>${x[0] === b.link ? "✓ " : ""}${esc(x[1])} (${esc(x[0])})</option>`;
    const body = cat ? L.filter((x) => x[4] === cat).map(opt).join("") : cats.map((c) => `<optgroup label="${esc(catName(c))}">${L.filter((x) => x[4] === c).map(opt).join("")}</optgroup>`).join("");
    return `<div class="pf-link"><div class="pf-chips"><span style="opacity:.7;align-self:center">หมวด</span><span class="pf-chip ${cat ? "" : "on"}" data-pf="lcat" data-v="">ทั้งหมด</span>${cats.map((c) => `<span class="pf-chip ${c === cat ? "on" : ""}" data-pf="lcat" data-v="${esc(c)}">${esc(catName(c))}</span>`).join("")}</div>
      <div style="display:flex;align-items:center;gap:8px;margin:6px 4px"><select class="in" data-pf-lsel="${esc(b.id)}" data-search="1" style="flex:1;min-width:0;color-scheme:dark"><option value="">(เลือกไอเท็มให้${esc(b.label)} · พิมพ์ค้นได้)</option>${body}</select>
      ${b.link ? `<button class="btn sm" data-pf="lunlink" data-id="${esc(b.id)}">↩ ยกเลิกผูก</button>` : ""}<button class="btn sm" data-pf="lclose">ปิด</button></div>
      <div class="pf-tip">เลือกไอเท็ม = ผูกทันที · ไอเท็มทั้งหมด ${L.length} อย่าง (ไม่มีปลา เหยื่อเดิม และวัตถุดิบปรุงยา)</div></div>`;
  }
  // ---------------- คลิก ----------------
  function click(e) {
    const el = e.target.closest && e.target.closest("[data-pf]");
    if (!el || !X) return false;
    const a = el.dataset.pf, d0 = el.dataset, sh = X.shops.find((s) => s.id === open);
    if (a === "tab") { tab = d0.v; open = ""; SX.renderAll(); return true; }
    if (a === "add") { SX.askText(`สร้าง${typeName(d0.v)}`, "ตั้งชื่อร้าน (ภาษาไทยได้) · NPC จะยืนตรงที่คุณยืน", typeName(d0.v), (t) => act("shopAdd", { type: d0.v, name: t }), { value: typeName(d0.v), max: 30, ok: "สร้างตรงนี้" }); return true; }
    if (a === "open") { open = d0.id; SX.renderAll(); return true; }
    if (a === "back") { open = ""; if (center()) { SX.go("shop"); return true; } SX.renderAll(); return true; }
    if (a === "range") { askNum("ระยะกด E ที่ร้าน", X.shopRangeM, "เมตร", 1, 20, (n) => act("settings", { shopRangeM: n })); return true; }
    if (sh) {
      if (a === "go") { act("shopGo", { id: sh.id }); return true; }
      if (a === "del") { SX.askText("ลบร้าน", `ลบ "${sh.name}"? NPC กับแผงจะหายไป`, null, () => act("shopDel", { id: sh.id }), { ok: "ลบ", danger: true }); return true; }
      if (a === "name") { SX.askText("ชื่อร้าน", "", sh.name, (t) => { if (!t) return false; act("shopEdit", { id: sh.id, name: t }); }, { value: sh.name, max: 30, ok: "บันทึก" }); return true; }
      if (a === "type") { SX.pickList("ประเภทร้าน", X.types.map(([k, l]) => [k, `${TYPE_IC[k]} ${l}`, ""]), sh.type, (v) => act("shopEdit", { id: sh.id, type: v })); return true; }
      if (a === "npc") { SX.pickList("คนขาย (NPC)", X.npcs.map(([k, l]) => [k, l, k]), sh.npc, (v) => act("shopEdit", { id: sh.id, npc: v })); return true; }
      if (a === "style") { SX.pickList("แผงร้าน (ของในเกม)", X.stalls.map(([k, l]) => [k, l, ""]), sh.stall.style, (v) => act("shopEdit", { id: sh.id, style: v })); return true; }
      if (a === "pole") { act("shopEdit", { id: sh.id, pole: !sh.stall.pole }); return true; }
      if (a === "move") { SX.askText("ย้ายร้าน", `ย้าย "${sh.name}" มาตรงที่คุณยืน?`, null, () => act("shopEdit", { id: sh.id, moveHere: true }), { ok: "ย้ายมาตรงนี้" }); return true; }
      if (a === "nudge") { act("shopEdit", { id: sh.id, nudge: { [d0.k]: Number(d0.v) } }); return true; }
      if (a === "reset") { act("shopEdit", { id: sh.id, resetStall: true }); return true; }
      if (a === "respawn") { act("shopEdit", { id: sh.id, respawn: true }); return true; }
    }
    if (a === "bprice") { const b = X.baits.find((x) => x.id === d0.id); if (b) askNum(`ราคา${b.label}`, b.price, X.currency, 0, 1000000, (n) => act("baitPrice", { id: b.id, price: n })); return true; }
    if (a === "boff") { const b = X.baits.find((x) => x.id === d0.id); if (b) act("baitOff", { id: b.id, off: !b.off }); return true; }
    if (a === "blink") { lsel = lsel === d0.id ? "" : d0.id; SX.renderAll(); return true; }
    if (a === "lcat") { lcat = d0.v || ""; SX.renderAll(); return true; }
    if (a === "lclose") { lsel = ""; SX.renderAll(); return true; }
    if (a === "lunlink") { act("baitLink", { id: d0.id, item: "" }); return true; }
    if (a === "fprice") { const f = X.fish.find((x) => x.id === d0.id); if (f) askNum(`ราคารับซื้อ${f.label}`, f.price, `${X.currency} ต่อตัว`, 0, 1000000, (n) => act("fishPrice", { id: f.id, price: n })); return true; }
    if (a === "fmodel") { act("fishModel", { id: d0.id }); return true; }
    if (a === "need") { act("settings", { baitNeed: !X.baitNeed }); return true; }
    if (a === "sadd") { SX.askText("จุดตกปลาใหม่", "ตั้งชื่อ (เว้นว่างได้)", "", (t) => act("spotAdd", { name: t }), { max: 30, ok: "เพิ่มตรงนี้" }); return true; }
    const sp = X.spots.find((s) => s.id === d0.id);
    if (sp) {
      if (a === "sname") { SX.askText("ชื่อจุดตกปลา", "", sp.name, (t) => { if (!t) return false; act("spotEdit", { id: sp.id, name: t }); }, { value: sp.name, max: 30, ok: "บันทึก" }); return true; }
      if (a === "sr") { askNum(`รัศมี ${sp.name}`, sp.r, "เมตร (0 = ใช้ค่ากลาง)", 0, 100, (n) => act("spotEdit", { id: sp.id, r: n })); return true; }
      if (a === "sface") { act("spotEdit", { id: sp.id, faceHere: true }); return true; }
      if (a === "sgo") { act("spotGo", { id: sp.id }); return true; }
      if (a === "sdel") { SX.askText("ลบจุดตกปลา", `ลบ "${sp.name}"?`, null, () => act("spotDel", { id: sp.id }), { ok: "ลบ", danger: true }); return true; }
    }
    if (a === "tm" && TM[d0.k]) {
      const [title, unit, lo, hi] = TM[d0.k], [g, k2] = d0.k.split(".");
      askNum(title, curOf(d0.k), unit, lo, hi, (n) => act("timing", k2 ? { [g]: { [k2]: n } } : { [g]: n }));
      return true;
    }
    if (a === "lock") { act("timing", { lockLegs: !(X.timing || {}).lockLegs }); return true; }
    if (a === "lturn") { act("timing", { leap: { nudge: { [d0.k]: Number(d0.v) } } }); return true; }
    if (a === "wanim") { const T = X.timing || {}; SX.pickList("ท่าระหว่างรอปลา", (T.waitStyles || []).map(([k, l]) => [k, l, ""]), T.waitAnim, (v) => act("timing", { waitAnim: v })); return true; }
    if (a === "fly") { act("timing", { leap: { fly: !((X.timing || {}).leap || {}).fly } }); return true; }
    if (a === "sfile") { const T = X.timing || {}, cur = ((T.sounds || {})[d0.k] || {}).file || ""; SX.pickList("เลือกเสียง", [["", "— ไม่มีเสียง —", ""], ...(T.soundFiles || []).map((f) => [f.file, f.name, f.file])], cur, (v) => { act("timing", { sounds: { [d0.k]: { file: v } } }); }); return true; }
    if (a === "splay") { sndPlay(d0.k); return true; }
    if (a === "svol") { const c = ((X.timing || {}).sounds || {})[d0.k] || {}; askNum("ความดังของเสียง", c.vol, "% (0-100)", 0, 100, (n) => act("timing", { sounds: { [d0.k]: { vol: n } } })); return true; }
    if (a === "won") { act("timing", { water: { on: !((X.timing || {}).water || {}).on } }); return true; }
    if (a === "hon") { act("timing", { hand: { on: !((X.timing || {}).hand || {}).on } }); return true; }
    if (a === "hnudge") { act("timing", { hand: { nudge: { [d0.k]: Number(d0.v) } } }); return true; }
    if (a === "htest") { act("timing", { hand: { test: true } }); return true; }
    if (a === "hreset") { act("timing", { hand: { reset: true, test: true } }); return true; }
    if (a === "ltest") { act("timing", { leap: { test: true } }); return true; }
    if (a === "lreset") { act("timing", { leap: { reset: true, test: true } }); return true; }
    if (a === "hfade") { askNum("ป้ายจุดตกปลาจางหายหลัง (0 = โชว์ตลอด)", X.hintFadeSec, "วินาที", 0, 120, (n) => act("settings", { hintFadeSec: n })); return true; }
    if (a === "srad") { askNum("รัศมีค่ากลาง", X.spotRadiusM, "เมตร", 1, 100, (n) => act("settings", { spotRadiusM: n })); return true; }
    return true;
  }
  // v1.11.1 ดรอปดาวน์ผูกไอเท็มเปลี่ยน = ผูกเหยื่อกับไอเท็มนั้น
  function change(e) {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.pfLsel || !X) return false;
    if (el.value) act("baitLink", { id: el.dataset.pfLsel, item: el.value });
    return true;
  }
  SX.registerPage(ID, { render, click, change, data(d) { X = d; return true; } });
})();
