// =====================================================================
// sixski-warp v1.3.0: หน้า 🌀 สถานีวาร์ป ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 🔥 สถานี · 📍 สถานที่ · 👤 ผู้เล่น (ค้นพบ) · ⚙️ ตั้งค่า (🧪 โหมดทดสอบ อยู่บนสุด)
// =====================================================================
(() => {
  const ID = "warp";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "st", pq = "", pqTimer = 0, pd = "";
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const dm = (d) => (d == null ? "คนละแผนที่" : `${d < 10 ? d.toFixed(1) : Math.round(d)} ม.`);
  const houseTh = (k) => ((X.houses || []).find((h) => h[0] === k) || [0, ""])[1];
  const stOf = (id) => X && X.stations.find((s) => s.id === id);
  const plOf = (id) => X && X.places.find((p) => p.id === id);
  const op = (v, a, b, right) => `<div class="op" data-pick="${v}"><div>${a}${b ? `<small style="display:block;color:#8d8d94">${b}</small>` : ""}</div>${right != null ? right : `<span class="ch">›</span>`}</div>`;
  const askNum = (title, cur, unit, lo, hi, fn) => SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });
  const LOOK = { npc: ["🧍", "NPC คน"], prop: ["🪑", "พร็อพ"], label: ["🪧", "ป้ายลอยอย่างเดียว"] };
  const ICONS = ["📍", "🏰", "🏘️", "🌲", "⛰️", "🌊", "🏝️", "⚔️", "🕳️", "🏛️", "⛪", "🗼", "🍺", "🛒", "🐉", "🔮", "🌙", "⭐"];

  function tabs() {
    const T = [["st", "🔥 สถานี", P("warpManage")], ["pl", "📍 สถานที่", P("warpManage")], ["pp", "👤 ผู้เล่น", P("warpPlayers")], ["set", "⚙️ ตั้งค่า", P("warpSettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "st";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-wp="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function banner() {
    const w = [];
    if (X.settings.testAll) w.push(`<div class="wp-test">🧪 โหมดทดสอบเปิดอยู่ · ทุกคนไปได้ทุกที่ (เตาเฉพาะบ้านยังกันอยู่) ${P("warpSettings") ? `<button class="btn sm" data-wp="testoff">ปิด</button>` : ""}</div>`);
    if (!X.bag) w.push(`<div class="wp-warn">⚠️ ไม่พบ Portkey_Bag · ใช้ผงฟลูเดินทางไม่ได้</div>`);
    if (!X.dorm && X.places.some((p) => p.house)) w.push(`<div class="wp-warn">⚠️ ไม่พบ Portkey_Dormitory · เตาเฉพาะบ้านเห็นได้แค่แอดมิน</div>`);
    return w.join("");
  }
  // ---------------- 🔥 สถานี ----------------
  function stTab() {
    const rows = X.stations.map((s) => SX.row(`data-wp="stedit" data-id="${esc(s.id)}"`, `<span class="ic">${LOOK[s.look] ? LOOK[s.look][0] : "🔥"}</span>`,
      `${esc(s.name)} ${s.on === false ? `<span class="wp-bp off">ปิด</span>` : ""}${s.floo ? ` <span class="wp-bp">เตา · Alt</span>` : ""}`,
      `${LOOK[s.look] ? LOOK[s.look][1] : s.look}${s.lookName ? ` · ${esc(s.lookName)}` : ""} · ${dm(s.d)}`,
      `<button class="btn sm" data-wp="stgoto" data-id="${esc(s.id)}" ${s.d == null ? "disabled" : ""}>📍</button><span class="ch">›</span>`)).join("");
    const warn = [!X.charApi ? "เซิร์ฟไม่มี Character API · สถานีแบบ NPC จะเห็นแค่ป้าย" : "", !X.objApi ? "เซิร์ฟไม่มี WorldObject API · สถานีแบบพร็อพจะเห็นแค่ป้าย" : ""].filter(Boolean).map((t) => `<div class="wp-warn">⚠️ ${esc(t)}</div>`).join("");
    return `${warn}<div class="wp-tip">ไปยืนตรงจุดที่จะตั้งสถานี แล้วเลือกหน้าตา · ผู้เล่นเดินมาใกล้แล้วกด <b>F</b> = เปิดรายชื่อสถานที่ · ถ้าเป็นเตาผงฟลู กดที่สถานีแล้วเปิด "เตาผงฟลู" ผู้เล่นจะใช้ปุ่ม <b>Alt</b> แทนและไม่มีป้าย · ทุกสถานีเห็นสถานที่ชุดเดียวกัน</div>
      <div class="wp-chips"><span class="wp-chip on" data-wp="stadd" data-v="npc">🧍 ＋ NPC</span><span class="wp-chip on" data-wp="stadd" data-v="prop">🪑 ＋ พร็อพ</span><span class="wp-chip on" data-wp="stadd" data-v="label">🪧 ＋ ป้ายลอย</span></div>
      ${rows || `<div class="empty">ยังไม่มีสถานี</div>`}`;
  }
  function stSheet(s) {
    const L = LOOK[s.look] || ["🔥", s.look];
    SX.openSheet(`<h4>🔥 ${esc(s.name)}</h4>
      ${op("name", "ชื่อสถานี (ป้ายลอย)", esc(s.name))}
      ${op("look", "หน้าตา", `${L[0]} ${L[1]}`)}
      ${s.look === "npc" ? op("npc", "หน้าตา NPC", esc(s.lookName || s.npc)) : ""}
      ${s.look === "prop" ? op("prop", "โมเดลพร็อพ", esc(s.lookName || s.prop)) + op("propPath", "✏️ ใส่ path โมเดลเอง", "/Game/…/SM_X.SM_X") + op("scale", "ขนาด", `×${s.scale}`) : ""}
      ${s.look !== "label" ? op("turn", "↻ หมุน 45°", `ตอนนี้ ${Math.round(s.yaw || 0)}°`) : ""}
      ${op("floo", "เตาผงฟลู (กด Alt ไม่มีป้าย)", "ปิด = มีป้ายและกด F", SX.sw(!!s.floo, ""))}
      ${s.floo ? "" : op("labelCm", "ความสูงป้ายจากพื้น", `${s.labelCm} ซม.`)}
      ${op("on", "เปิดใช้งาน", "ปิด = ซ่อนทั้งตัวและป้าย", SX.sw(s.on !== false, ""))}
      ${op("here", "📍 ย้ายมาตรงที่ฉันยืน", s.look === "label" ? "" : "วางข้างหน้า 1.5 ม. หันหน้าเข้าหาคุณ")}
      ${op("del", "🗑 ลบสถานีนี้", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      const set = (o) => act("stSet", { id: s.id, ...o });
      if (v === "name") { SX.askText("ชื่อสถานี", "ขึ้นบนป้ายลอย (ภาษาไทยได้)", s.name, (t) => { if (!t) return false; set({ name: t }); }, { value: s.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "look") { SX.pickList("หน้าตาสถานี", Object.entries(LOOK).map(([k, [i, n]]) => [k, `${i} ${n}`, k === "label" ? "ใช้คู่กับของในเกม เช่น เตา Floo" : ""]), s.look, (k) => set({ look: k })); return false; }
      if (v === "npc") { SX.pickList("หน้าตา NPC", (X.looks || []).map(([k, n]) => [k, n, k]), s.npc, (k) => set({ npc: k })); return false; }
      if (v === "prop") { SX.pickList("โมเดลพร็อพ", (X.presets || []).map(([k, n]) => [k, n, ""]), s.prop, (k) => set({ prop: k })); return false; }
      if (v === "propPath") { SX.askText("path โมเดล", "ขึ้นต้นด้วย /Game/ (คัดลอกจากคลังพร็อพ)", s.prop, (t) => { if (!t) return false; set({ prop: t.trim() }); }, { value: s.prop, max: 300, ok: "ใช้โมเดลนี้" }); return false; }
      if (v === "scale") { askNum("ขนาดพร็อพ", s.scale, "เท่า", 0.1, 10, (n) => set({ scale: n })); return false; }
      if (v === "turn") { set({ turn: 45 }); return false; }
      if (v === "labelCm") { askNum("ความสูงป้ายจากพื้น", s.labelCm, "ซม.", 0, 2000, (n) => set({ labelCm: n })); return false; }
      if (v === "floo") { set({ floo: !s.floo }); return; }
      if (v === "on") { set({ on: s.on === false }); return; }
      if (v === "here") { set({ here: true }); return; }
      if (v === "del") { SX.askText("ลบสถานี", `ลบ "${s.name}"? (สถานที่ไม่หาย)`, null, () => act("stDel", { id: s.id }), { ok: "ลบ", danger: true }); return false; }
      return false;
    });
  }
  // ---------------- 📍 สถานที่ ----------------
  function plTab() {
    let html = "", last = null;
    for (const p of X.places) {
      if (p.cat !== last) { last = p.cat; html += `<div class="sec h">${esc(p.cat || "อื่น ๆ")}</div>`; }
      html += SX.row(`data-wp="pledit" data-id="${esc(p.id)}"`, `<span class="ic">${esc(p.icon || "📍")}</span>`,
        `${esc(p.name)} ${p.on === false ? `<span class="wp-bp off">ปิด</span>` : ""}${p.start ? ` <span class="wp-bp on">ปลดล็อกตั้งแต่แรก</span>` : ""}${houseTh(p.house) ? ` <span class="wp-bp">เฉพาะ${esc(houseTh(p.house))}</span>` : ""}`,
        `ค้นพบแล้ว ${p.found} คน · ${dm(p.d)}`,
        `<button class="btn sm" data-wp="plgoto" data-id="${esc(p.id)}" ${p.d == null ? "disabled" : ""}>📍</button><span class="ch">›</span>`);
    }
    return `<div class="wp-tip">ไปยืนตรงจุดที่อยากให้วาร์ปไปถึง แล้วกด ＋ · ผู้เล่นเดินถึงในรัศมี ${X.settings.discoverM} ม. = ค้นพบ · เดินทางใช้ผงฟลู 1 อันเท่ากันทุกที่</div>
      <div class="wp-chips"><span class="wp-chip on" data-wp="pladd">＋ สถานที่ตรงที่ฉันยืน</span><span class="wp-chip" data-wp="plcoords">⌖ ใส่พิกัดเอง</span><span class="wp-chip" data-wp="cats">🗂 หมวด (${X.cats.length})</span></div>
      ${html || `<div class="empty">ยังไม่มีสถานที่</div>`}`;
  }
  function plSheet(p) {
    SX.openSheet(`<h4>${esc(p.icon || "📍")} ${esc(p.name)}</h4>
      ${op("name", "ชื่อ", esc(p.name))}${op("icon", "ไอคอน", esc(p.icon || "📍"))}${op("cat", "หมวด", esc(p.cat))}
      ${op("house", "เฉพาะบ้าน", houseTh(p.house) ? `${esc(houseTh(p.house))} · บ้านอื่นไม่เห็นและไม่ค้นพบ แอดมินไปได้` : "ทุกบ้านไปได้")}
      ${op("order", "ลำดับในหมวด", `${p.order || 0} (น้อยขึ้นก่อน)`)}
      ${op("start", "ปลดล็อกตั้งแต่แรก", "ไปได้เลยโดยไม่ต้องค้นพบก่อน", SX.sw(!!p.start, ""))}
      ${op("on", "เปิดใช้งาน", "ปิด = ไม่ขึ้นในรายชื่อ", SX.sw(p.on !== false, ""))}
      ${op("here", "📍 ย้ายจุดมาตรงที่ฉันยืน", "")}
      ${op("del", "🗑 ลบสถานที่นี้", "การค้นพบของผู้เล่นที่นี่จะหายด้วย")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      const set = (o) => act("plSet", { id: p.id, ...o });
      if (v === "name") { SX.askText("ชื่อสถานที่", "", p.name, (t) => { if (!t) return false; set({ name: t }); }, { value: p.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "icon") { SX.pickList("ไอคอน", ICONS.map((i) => [i, i, ""]), p.icon || "📍", (i) => set({ icon: i })); return false; }
      if (v === "cat") { SX.pickList("หมวด", X.cats.map((c) => [c, c, ""]), p.cat, (c) => set({ cat: c })); return false; }
      if (v === "house") { SX.pickList("เฉพาะบ้าน", [["all", "ทุกบ้าน", ""]].concat((X.houses || []).map(([k, n]) => [k, n, "บ้านอื่นไม่เห็นในรายชื่อ"])), p.house || "all", (k) => set({ house: k === "all" ? "" : k })); return false; }
      if (v === "order") { askNum("ลำดับในหมวด", p.order || 0, "", -999, 999, (n) => set({ order: n })); return false; }
      if (v === "start") { set({ start: !p.start }); return; }
      if (v === "on") { set({ on: p.on === false }); return; }
      if (v === "here") { set({ here: true }); return; }
      if (v === "del") { SX.askText("ลบสถานที่", `ลบ "${p.name}"?`, null, () => act("plDel", { id: p.id }), { ok: "ลบ", danger: true }); return false; }
      return false;
    });
  }
  function catsSheet() {
    const cats = X.cats.slice();
    SX.openSheet(`<h4>🗂 หมวดสถานที่</h4><p>เรียงตามนี้ในหน้าต่างวาร์ป · สูงสุด 12 หมวด</p>
      ${cats.map((c, i) => op(`c:${i}`, esc(c), "", `<span class="ch">✎</span>`)).join("")}
      ${cats.length < 12 ? op("add", "＋ เพิ่มหมวด", "") : ""}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "add") { SX.askText("หมวดใหม่", "ใส่อีโมจินำหน้าได้ เช่น 🏝️ เกาะ", "", (t) => { if (!t) return false; act("cats", { cats: cats.concat(t.trim()) }); }, { max: 24, ok: "เพิ่ม" }); return false; }
      if (v.startsWith("c:")) {
        const i = Number(v.slice(2)), c = cats[i];
        SX.pickList(c, [["ren", "✎ เปลี่ยนชื่อ", ""], ["up", "⬆ เลื่อนขึ้น", ""], ["down", "⬇ เลื่อนลง", ""], ["del", "🗑 ลบหมวด", "สถานที่ในหมวดนี้ย้ายไปหมวดแรก"]], "", (k) => {
          const n = cats.slice();
          if (k === "ren") { SX.askText("เปลี่ยนชื่อหมวด", "", c, (t) => { if (!t) return false; n[i] = t.trim(); act("cats", { cats: n, rename: [c, t.trim()] }); }, { value: c, max: 24, ok: "บันทึก" }); return false; }
          if (k === "up" && i > 0) [n[i - 1], n[i]] = [n[i], n[i - 1]];
          if (k === "down" && i < n.length - 1) [n[i + 1], n[i]] = [n[i], n[i + 1]];
          if (k === "del") { if (n.length <= 1) { SX.toast("ต้องมีอย่างน้อย 1 หมวด", false); return false; } n.splice(i, 1); }
          act("cats", { cats: n });
        });
        return false;
      }
      return false;
    });
  }
  // ---------------- 👤 ผู้เล่น ----------------
  function ppTab() {
    if (pd && X.pdetail && X.pdetail.acc === pd) {
      const d = X.pdetail, has = new Set(d.ids);
      const rows = X.places.map((p) => SX.row("", `<span class="ic">${esc(p.icon || "📍")}</span>`, esc(p.name), `${esc(p.cat)}${houseTh(p.house) ? ` · เฉพาะ${esc(houseTh(p.house))}` : ""}${p.start ? " · ปลดล็อกตั้งแต่แรก" : ""}`, SX.sw(has.has(p.id) || !!p.start, `data-wp="ptog" data-id="${esc(p.id)}"`, !!p.start), false)).join("");
      return `<div class="wp-head"><button class="btn sm" data-wp="pback">‹ ทั้งหมด</button><b>👤 ${esc(d.name)}${SX.sub ? SX.sub(d.sub) : ""}</b><span class="wp-bp">${d.ids.filter((id) => plOf(id)).length} / ${X.total}</span></div>
        <div class="wp-chips"><span class="wp-chip on" data-wp="punlock" data-acc="${esc(d.acc)}" data-n="${esc(d.name)}">🔓 ปลดล็อกทุกที่</span><span class="wp-chip red" data-wp="preset" data-acc="${esc(d.acc)}" data-n="${esc(d.name)}">⟲ รีเซ็ตการค้นพบ</span></div>
        <div class="wp-tip">เปิด / ปิด สวิตช์ = ปลดล็อก / ล็อกทีละที่</div>${rows || `<div class="empty">ยังไม่มีสถานที่</div>`}`;
    }
    const rows = X.players.map((r) => SX.row(`data-wp="popen" data-acc="${esc(r.acc)}"`, `<span class="ic">${r.on ? "🟢" : "⚪"}</span>`, esc(r.name) + (SX.sub ? SX.sub(r.sub) : ""), `ค้นพบ ${r.n} / ${X.total}`, `<span class="ch">›</span>`)).join("");
    return `<div class="wp-tip">ออนไลน์ขึ้นก่อน · กดชื่อเพื่อปลดล็อก / รีเซ็ตทีละคน</div>
      <input class="in" id="wp-pq" placeholder="ค้นหาชื่อหรือ Discord" value="${esc(pq)}" style="margin:6px 4px;width:calc(100% - 8px)">
      ${rows || `<div class="empty">ยังไม่มีข้อมูล</div>`}`;
  }
  // ---------------- ⚙️ ตั้งค่า ----------------
  function setTab() {
    const s = X.settings, r = (k, i, a, b, v) => SX.row(`data-wp="set" data-v="${k}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${v}</span><span class="ch">›</span>`);
    const sw = (k, i, a, b, on) => SX.row("", `<span class="ic">${i}</span>`, a, b, SX.sw(on, `data-wp="sw" data-v="${k}"`), false);
    return `<div class="sec h">🧪 ทดสอบ</div>
      ${sw("testAll", "🧪", "ปลดล็อกทุกที่ (โหมดทดสอบ)", "เปิด = ทุกคนไปได้ทุกที่ทันที (ยกเว้นเตาของบ้านอื่น) · ปิดแล้วกลับเป็นโหมดค้นพบ ความคืบหน้าไม่หาย", !!s.testAll)}
      <div class="sec h">🔓 การค้นพบ</div>
      ${r("discoverM", "🧭", "รัศมีค้นพบ", "เดินเข้าใกล้สถานที่เท่านี้ = ปลดล็อก", `${s.discoverM} ม.`)}
      ${sw("hideLocked", "🙈", "ซ่อนที่ยังไม่ค้นพบ", "ปิด = ขึ้นเป็น ??? ให้รู้ว่ายังมีที่ให้หา", !!s.hideLocked)}
      ${sw("notifyFound", "🔔", "แจ้งเตือนตอนค้นพบ", "แถบกลางจอ", s.notifyFound !== false)}
      <div class="sec h">🌀 การวาร์ป</div>
      ${r("useRangeM", "🔥", "ระยะกด F / Alt ที่สถานี", "", `${s.useRangeM} ม.`)}
      ${r("hereM", "📍", "ระยะ \"คุณอยู่ที่นี่\"", "อยู่ใกล้สถานที่เท่านี้ = วาร์ปไปที่นั่นไม่ได้", `${s.hereM} ม.`)}
      ${r("cooldownSec", "⏱", "คูลดาวน์วาร์ป", "", `${s.cooldownSec} วิ`)}
      ${sw("fx", "✨", "ควันวิเศษตอนวาร์ป", "คนรอบข้างเห็นตอนหาย / โผล่", s.fx !== false)}
      <div class="sec h">👁 ป้าย</div>
      ${X.look.fromProps ? r("", "👁", "ระยะมองเห็นป้ายสถานี", "ตั้งที่ 🪑 พร็อพ › ⚙️ ตั้งค่า › 👁 ระยะมองเห็นป้าย", `${X.look.rangeM} ม.`) : r("labelM", "👁", "ระยะมองเห็นป้ายสถานี", "ใช้ค่านี้เพราะยังไม่มี Portkey_Props v1.6.6+", `${s.labelM} ม.`)}
      ${r("streamRangeM", "📡", "ระยะโหลดพร็อพของสถานี", "", `${s.streamRangeM} ม.`)}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "วาร์ป"</div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="wpg">${tabs()}${banner()}${tab === "pl" ? plTab() : tab === "pp" ? ppTab() : tab === "set" ? setTab() : stTab()}</div>`;
  }
  // ---------------- คลิก ----------------
  function click(e) {
    const el = e.target.closest("[data-wp]");
    if (!el || el.disabled) return !!e.target.closest(".wpg");
    const d = el.dataset, a = d.wp;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "testoff") { act("settings", { testAll: false }); return true; }
    if (a === "stadd") { SX.askText(`วางสถานี ${LOOK[d.v][0]} ${LOOK[d.v][1]}`, "ชื่อสถานี (ขึ้นบนป้ายลอย)", "เช่น เตาฟลูฮอกส์มี้ด", (t) => { act("stAdd", { look: d.v, name: t || "สถานีวาร์ป" }); }, { max: 30, ok: "วาง" }); return true; }
    if (a === "stgoto") { e.stopPropagation(); act("stGoto", { id: d.id }); return true; }
    if (a === "stedit") { const s = stOf(d.id); if (s) stSheet(s); return true; }
    if (a === "pladd") { SX.askText("สถานที่ใหม่ (ตรงที่คุณยืน)", "ชื่อสถานที่", "เช่น ฮอกส์มี้ด", (t) => { if (!t) return false; act("plAdd", { name: t }); }, { max: 30, ok: "เพิ่ม" }); return true; }
    if (a === "plcoords") {
      SX.askText("สถานที่จากพิกัด", "ใส่ ชื่อ, x, y, z เช่น ฮอกส์มี้ด, 367110, -461423, -77", "", (t) => {
        const m = String(t).split(",").map((x) => x.trim()); const [x, y, z] = m.slice(-3).map((v) => Number(v.replace(/^[XYZ]\s*=\s*/i, "")));
        const name = m.slice(0, -3).join(",").trim();
        if (!name || ![x, y, z].every(Number.isFinite)) { SX.toast("ใส่แบบ ชื่อ, x, y, z", false); return false; }
        act("plAdd", { name, coords: { x, y, z } });
      }, { max: 120, ok: "เพิ่ม" });
      return true;
    }
    if (a === "cats") { catsSheet(); return true; }
    if (a === "plgoto") { e.stopPropagation(); act("plGoto", { id: d.id }); return true; }
    if (a === "pledit") { const p = plOf(d.id); if (p) plSheet(p); return true; }
    if (a === "popen") { pd = d.acc; SX.get(ID); return true; }
    if (a === "pback") { pd = ""; SX.get(ID); SX.renderAll(); return true; }
    if (a === "ptog") { act("pToggle", { acc: pd, place: d.id }); return true; }
    if (a === "punlock") { SX.askText("ปลดล็อกทุกที่", `ให้ ${d.n} วาร์ปได้ทุกที่?`, null, () => act("pUnlockAll", { acc: d.acc }), { ok: "ปลดล็อก" }); return true; }
    if (a === "preset") { SX.askText("รีเซ็ตการค้นพบ", `ล้างสถานที่ที่ ${d.n} ค้นพบทั้งหมด? (ต้องเดินหาใหม่)`, null, () => act("pReset", { acc: d.acc }), { ok: "รีเซ็ต", danger: true }); return true; }
    if (a === "sw") { const k = d.v, s = X.settings; act("settings", { [k]: k === "testAll" || k === "hideLocked" ? !s[k] : s[k] === false }); return true; }
    if (a === "set") {
      const s = X.settings, k = d.v;
      const map = { discoverM: ["รัศมีค้นพบ", 1, 500, "เมตร"], useRangeM: ["ระยะกด F / Alt ที่สถานี", 1, 20, "เมตร"], hereM: ["ระยะ \"คุณอยู่ที่นี่\"", 0, 500, "เมตร"], cooldownSec: ["คูลดาวน์วาร์ป", 0, 3600, "วินาที"], labelM: ["ระยะมองเห็นป้ายสถานี", 1, 200, "เมตร"], streamRangeM: ["ระยะโหลดพร็อพ", 10, 2000, "เมตร"] };
      if (map[k]) { const [t, lo, hi, u] = map[k]; askNum(t, s[k], u, lo, hi, (n) => act("settings", { [k]: n })); }
      return true;
    }
    return true;
  }
  function input(e) {
    if (e.target.id === "wp-pq") { pq = e.target.value; clearTimeout(pqTimer); pqTimer = setTimeout(() => SX.get(ID), 300); return true; }
    return false;
  }
  SX.registerPage(ID, {
    render, click, input,
    opts: () => ({ q: pq, pd }),
    data(d) {
      const typing = document.activeElement && document.activeElement.id === "wp-pq";
      X = d; return !typing;
    },
  });
})();
