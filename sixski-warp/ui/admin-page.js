// =====================================================================
// sixski-warp v1.5.0: หน้า 🌀 สถานีวาร์ป ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 🔥 ผงฟลู (ผู้เล่น) · 🛡️ แอดมิน (เสา + สถานที่ที่ปักไว้) · 📍 จุดบนแผนที่ (ชื่อ หมุด รออนุมัติ) · 👤 ผู้เล่น (ค้นพบ) · ⚙️ ตั้งค่า (🧪 โหมดทดสอบ อยู่บนสุด)
// =====================================================================
(() => {
  const ID = "warp";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "fl", fq = "", pick = false, sel = new Set(), pq = "", pqTimer = 0, pd = "";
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
    const T = [["fl", "🔥 ผงฟลู", P("warpManage")], ["ad", "🛡️ แอดมิน", P("warpManage")], ["ar", `📍 จุดบนแผนที่${X.wait ? ` <span class="wp-n">${X.wait}</span>` : ""}`, P("warpManage")], ["pp", "👤 ผู้เล่น", P("warpPlayers")], ["set", "⚙️ ตั้งค่า", P("warpSettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "fl";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-wp="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function banner() {
    const w = [];
    if (X.settings.testAll) w.push(`<div class="wp-test">🧪 โหมดทดสอบเปิดอยู่ · ทุกคนไปได้ทุกที่ (เตาเฉพาะบ้านยังกันอยู่) ${P("warpSettings") ? `<button class="btn sm" data-wp="testoff">ปิด</button>` : ""}</div>`);
    if (!X.bag) w.push(`<div class="wp-warn">⚠️ ไม่พบ Portkey_Bag · ใช้ผงฟลูเดินทางไม่ได้</div>`);
    if (!X.dorm && X.stations.some((s) => s.floo && s.house)) w.push(`<div class="wp-warn">⚠️ ไม่พบ Portkey_Dormitory · เตาเฉพาะบ้านเห็นได้แค่แอดมิน</div>`);
    return w.join("");
  }
  // ---------------- รายชื่อจุด (🔥 เตาผงฟลู / 🛡️ เสาแอดมิน) ----------------
  const hit = (...t) => !fq || t.join(" ").toLowerCase().includes(fq.trim().toLowerCase());
  const search = (ph) => `<input class="in" id="wp-fq" placeholder="${ph}" value="${esc(fq)}" style="margin:6px 4px;width:calc(100% - 8px)">`;
  const listOf = (floo) => X.stations.filter((s) => !!s.floo === floo && hit(s.name, s.en || "", s.cat || "", houseTh(s.house)));
  function stRow(s) {
    const on = sel.has(s.id);
    return SX.row(`data-wp="${pick ? "stpick" : "stedit"}" data-id="${esc(s.id)}"`, `<span class="ic">${pick ? (on ? "☑" : "☐") : s.floo ? "🔥" : LOOK[s.look] ? LOOK[s.look][0] : "🛡️"}</span>`,
      `${esc(s.name)} ${s.on === false ? `<span class="wp-bp off">ปิด</span>` : ""}${s.floo && houseTh(s.house) ? ` <span class="wp-bp">เฉพาะ${esc(houseTh(s.house))}</span>` : ""}${s.floo && s.start ? ` <span class="wp-bp on">ปลดล็อกตั้งแต่แรก</span>` : ""}`,
      s.floo ? `${s.en ? `${esc(s.en)} · ` : ""}ค้นพบแล้ว ${s.found || 0} คน · ${dm(s.d)}` : `${LOOK[s.look] ? LOOK[s.look][1] : esc(s.look)}${s.lookName ? ` · ${esc(s.lookName)}` : ""} · ${dm(s.d)}`,
      pick ? "" : `<button class="btn sm" data-wp="stgoto" data-id="${esc(s.id)}" ${s.d == null ? "disabled" : ""}>📍</button><span class="ch">›</span>`);
  }
  function pickBar(floo) {
    if (!pick) return `<span class="wp-chip" data-wp="pick">☑ เลือกหลายจุด</span>`;
    const n = X.stations.filter((s) => sel.has(s.id)).length, b = (k, t, c) => `<span class="wp-chip ${c || ""}" data-wp="bulk" data-v="${k}">${t}</span>`;
    return `<span class="wp-chip on" data-wp="pick">เสร็จ</span><span class="wp-chip" data-wp="pickall">เลือกทั้งหมดที่เห็น</span><span class="wp-chip" data-wp="picknone">ล้าง</span>
      <div class="wp-pick"><b>เลือกแล้ว ${n} จุด</b>${n ? `${floo ? b("post", "🛡️ ย้ายไปแอดมิน") : b("floo", "🔥 ย้ายไปผงฟลู")}${b("on", "เปิด")}${b("off", "ปิด")}${b("del", "🗑 ลบ", "red")}` : ""}</div>`;
  }
  const warnApi = () => [!X.charApi ? "เซิร์ฟไม่มี Character API · จุดแบบ NPC จะเห็นแค่ป้าย" : "", !X.objApi ? "เซิร์ฟไม่มี WorldObject API · จุดแบบพร็อพจะเห็นแค่ป้าย" : ""].filter(Boolean).map((t) => `<div class="wp-warn">⚠️ ${esc(t)}</div>`).join("");
  function flList() {
    let html = "";
    const l = listOf(true), cats = X.flooCats || [];
    for (const c of cats.concat(l.some((s) => !cats.includes(s.cat)) ? [null] : [])) {
      const g = l.filter((s) => (c === null ? !cats.includes(s.cat) : s.cat === c)); if (!g.length) continue;
      html += `<div class="sec h">${esc(c || "เตาอื่น")} (${g.length})</div>${g.map(stRow).join("")}`;
    }
    return html || `<div class="empty">${fq ? "ไม่พบเตาชื่อนี้" : "ยังไม่มีเตาผงฟลู"}</div>`;
  }
  function flTab() {
    return `<div class="wp-tip">ผู้เล่นเดินไปที่เตาแล้วกด <b>Alt</b> ไปเตาอื่นที่เคยเดินไปถึง (${X.settings.discoverM} ม.) ใช้ผงฟลู 1 อัน · แอดมินเห็นทุกเตา</div>
      <div class="wp-chips"><span class="wp-chip on" data-wp="fladd">＋ ปักเตาตรงที่ฉันยืน</span>${(X.gone || []).length ? `<span class="wp-chip on" data-wp="flgone">🔍 หาเตาของเกม (${X.gone.length})</span>` : ""}${pickBar(true)}</div>
      ${search("ค้นหาเตา ไทยหรืออังกฤษ")}<div id="wp-list">${flList()}</div>`;
  }
  // ---------------- 🛡️ แอดมิน: เสา + สถานที่ที่ปักไว้ ----------------
  function adList() {
    const posts = listOf(false);
    return `<div class="sec h">🧍 เสา (${posts.length})</div>${posts.map(stRow).join("") || `<div class="empty">${fq ? "ไม่พบเสาชื่อนี้" : "ยังไม่มีเสา"}</div>`}${pick ? "" : plRows()}`;
  }
  function adTab() {
    return `${warnApi()}<div class="wp-tip">ผู้เล่นไม่เห็นและใช้ไม่ได้ · เสา: เดินไปกด <b>F</b> ไปได้ทุกเตาและทุกสถานที่ · สถานที่ที่ปักไว้: กด 📍 ไปได้จากทุกที่ · ไม่ใช้ผงฟลู</div>
      <div class="wp-chips"><span class="wp-chip on" data-wp="pladd">📍 ＋ ปักสถานที่ตรงที่ฉันยืน</span><span class="wp-chip" data-wp="plcoords">⌖ ใส่พิกัดเอง</span><span class="wp-chip" data-wp="cats">🗂 หมวด (${X.cats.length})</span></div>
      <div class="wp-chips"><span class="wp-chip on" data-wp="stadd" data-v="npc">🧍 ＋ เสา NPC</span><span class="wp-chip on" data-wp="stadd" data-v="prop">🪑 ＋ เสาพร็อพ</span><span class="wp-chip on" data-wp="stadd" data-v="label">🪧 ＋ ป้ายลอย</span>${pickBar(false)}</div>
      ${search("ค้นหาเสาหรือสถานที่")}<div id="wp-list">${adList()}</div>`;
  }
  function goneSheet() {
    const on = new Set(), box = () => document.getElementById("sheet-box"), draw = () => { const y = box() ? box().scrollTop : 0; SX.openSheet(`<h4>🔍 เตาของเกมที่ยังไม่ได้ใส่</h4>${op("all", "เลือกทั้งหมด", "", "")}${op("ok", `<b>เพิ่ม ${on.size} จุด</b>`, "")}
      ${X.gone.map((g) => op(`g:${g.id}`, esc(g.name), `${esc(g.en)} · ${esc(g.cat)}`, `<span class="ch">${on.has(g.id) ? "☑" : "☐"}</span>`)).join("")}
      <div class="ba"><button class="btn" data-cancel>ยกเลิก</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "ok") { if (!on.size) { SX.toast("ยังไม่ได้เลือกเตา", false); return false; } act("flAdd", { ids: [...on] }); return; }
      if (v === "all") for (const g of X.gone) on.add(g.id);
      else { const id = v.slice(2); if (on.has(id)) on.delete(id); else on.add(id); }
      draw(); return false;
    }); if (box()) box().scrollTop = y; };
    draw();
  }
  function stSheet(s) {
    const L = LOOK[s.look] || ["🔥", s.look];
    SX.openSheet(`<h4>${s.floo ? "🔥" : "🛡️"} ${esc(s.name)}</h4>
      ${op("name", s.floo ? "ชื่อเตา" : "ชื่อเสา (ป้ายลอย)", esc(s.name))}
      ${op("floo", "เตาผงฟลู", "เปิด = ผู้เล่นกด Alt · ปิด = เสาเฉพาะแอดมิน กด F", SX.sw(!!s.floo, ""))}
      ${s.floo ? op("house", "เฉพาะบ้าน", houseTh(s.house) ? `${esc(houseTh(s.house))} · บ้านอื่นไม่เห็นและไม่ค้นพบ แอดมินไปได้` : "ทุกบ้านไปได้")
        + op("cat", "หมวด", esc(s.cat || "เตาอื่น")) + op("start", "ปลดล็อกตั้งแต่แรก", "ไปได้เลยโดยไม่ต้องเดินไปถึงก่อน", SX.sw(!!s.start, "")) : ""}
      ${op("look", "หน้าตา", s.floo && s.look === "label" ? "ไม่มีของวาง (ใช้เตาของเกม)" : `${L[0]} ${L[1]}`)}
      ${s.look === "npc" ? op("npc", "หน้าตา NPC", esc(s.lookName || s.npc)) : ""}
      ${s.look === "prop" ? op("prop", "โมเดลพร็อพ", esc(s.lookName || s.prop)) + op("propPath", "✏️ ใส่ path โมเดลเอง", "/Game/…/SM_X.SM_X") + op("scale", "ขนาด", `×${s.scale}`) : ""}
      ${s.look !== "label" ? op("turn", "↻ หมุน 45°", `ตอนนี้ ${Math.round(s.yaw || 0)}°`) : ""}
      ${s.floo ? "" : op("labelCm", "ความสูงป้ายจากพื้น", `${s.labelCm} ซม.`)}
      ${op("on", "เปิดใช้งาน", "ปิด = ใช้ไม่ได้และไม่ขึ้นในรายชื่อ", SX.sw(s.on !== false, ""))}
      ${op("here", "📍 ย้ายมาตรงที่ฉันยืน", s.look === "label" ? (s.floo ? "ยืนหน้าเตาแล้วกด" : "") : "วางข้างหน้า 1.5 ม. หันหน้าเข้าหาคุณ")}
      ${op("del", s.floo ? "🗑 ลบเตานี้" : "🗑 ลบเสานี้", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      const set = (o) => act("stSet", { id: s.id, ...o });
      if (v === "name") { SX.askText(s.floo ? "ชื่อเตา" : "ชื่อเสา", "ภาษาไทยได้", s.name, (t) => { if (!t) return false; set({ name: t }); }, { value: s.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "house") { SX.pickList("เฉพาะบ้าน", [["all", "ทุกบ้าน", ""]].concat((X.houses || []).map(([k, n]) => [k, n, "บ้านอื่นไม่เห็นในรายชื่อ"])), s.house || "all", (k) => set({ house: k === "all" ? "" : k })); return false; }
      if (v === "cat") { SX.pickList("หมวด", (X.flooCats || []).map((c) => [c, c, ""]), s.cat, (c) => set({ cat: c })); return false; }
      if (v === "start") { set({ start: !s.start }); return; }
      if (v === "look") { SX.pickList("หน้าตา", Object.entries(LOOK).map(([k, [i, n]]) => [k, `${i} ${n}`, k === "label" ? "ใช้คู่กับของในเกม เช่น เตา Floo" : ""]), s.look, (k) => set({ look: k })); return false; }
      if (v === "npc") { SX.pickList("หน้าตา NPC", (X.looks || []).map(([k, n]) => [k, n, k]), s.npc, (k) => set({ npc: k })); return false; }
      if (v === "prop") { SX.pickList("โมเดลพร็อพ", (X.presets || []).map(([k, n]) => [k, n, ""]), s.prop, (k) => set({ prop: k })); return false; }
      if (v === "propPath") { SX.askText("path โมเดล", "ขึ้นต้นด้วย /Game/ (คัดลอกจากคลังพร็อพ)", s.prop, (t) => { if (!t) return false; set({ prop: t.trim() }); }, { value: s.prop, max: 300, ok: "ใช้โมเดลนี้" }); return false; }
      if (v === "scale") { askNum("ขนาดพร็อพ", s.scale, "เท่า", 0.1, 10, (n) => set({ scale: n })); return false; }
      if (v === "turn") { set({ turn: 45 }); return false; }
      if (v === "labelCm") { askNum("ความสูงป้ายจากพื้น", s.labelCm, "ซม.", 0, 2000, (n) => set({ labelCm: n })); return false; }
      if (v === "floo") { set({ floo: !s.floo }); return; }
      if (v === "on") { set({ on: s.on === false }); return; }
      if (v === "here") { set({ here: true }); return; }
      if (v === "del") { SX.askText("ลบ", `ลบ "${s.name}"?${s.ft ? " (ใส่กลับได้ที่ หาเตาของเกม)" : ""}`, null, () => act("stDel", { id: s.id }), { ok: "ลบ", danger: true }); return false; }
      return false;
    });
  }
  // ---------------- 📍 สถานที่ ----------------
  function plRows() {
    const list = X.places.filter((p) => hit(p.name, p.cat || ""));
    let html = "", last = null;
    for (const p of list) {
      if (p.cat !== last) { last = p.cat; html += `<div class="sec h">${esc(p.cat || "อื่น ๆ")}</div>`; }
      html += SX.row(`data-wp="pledit" data-id="${esc(p.id)}"`, `<span class="ic">${esc(p.icon || "📍")}</span>`,
        `${esc(p.name)} ${p.on === false ? `<span class="wp-bp off">ปิด</span>` : ""}`,
        dm(p.d),
        `<button class="btn sm" data-wp="plgoto" data-id="${esc(p.id)}" ${p.d == null ? "disabled" : ""}>📍</button><span class="ch">›</span>`);
    }
    return `<div class="sec h">📍 สถานที่ที่ปักไว้ (${list.length})</div>${html || `<div class="empty">${fq ? "ไม่พบสถานที่ชื่อนี้" : "ยังไม่มีสถานที่"}</div>`}`;
  }
  function plSheet(p) {
    SX.openSheet(`<h4>${esc(p.icon || "📍")} ${esc(p.name)}</h4>
      ${op("name", "ชื่อ", esc(p.name))}${op("icon", "ไอคอน", esc(p.icon || "📍"))}${op("cat", "หมวด", esc(p.cat))}
      ${op("order", "ลำดับในหมวด", `${p.order || 0} (น้อยขึ้นก่อน)`)}
      ${op("on", "เปิดใช้งาน", "ปิด = ไม่ขึ้นในรายชื่อ", SX.sw(p.on !== false, ""))}
      ${op("here", "📍 ย้ายจุดมาตรงที่ฉันยืน", "")}
      ${op("del", "🗑 ลบสถานที่นี้", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      const set = (o) => act("plSet", { id: p.id, ...o });
      if (v === "name") { SX.askText("ชื่อสถานที่", "", p.name, (t) => { if (!t) return false; set({ name: t }); }, { value: p.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "icon") { SX.pickList("ไอคอน", ICONS.map((i) => [i, i, ""]), p.icon || "📍", (i) => set({ icon: i })); return false; }
      if (v === "cat") { SX.pickList("หมวด", X.cats.map((c) => [c, c, ""]), p.cat, (c) => set({ cat: c })); return false; }
      if (v === "order") { askNum("ลำดับในหมวด", p.order || 0, "", -999, 999, (n) => set({ order: n })); return false; }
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
  // ---------------- 📍 จุดบนแผนที่ ----------------
  const arOf = (id) => X && (X.areas || []).find((a) => a.id === id);
  const when = (t) => { try { return new Date(t).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
  const rText = (a) => (a.r > 0 ? `ระยะ ${a.r} ม.` : "ทั้งพื้นที่ของเกม");
  function arRow(a) {
    const go = `<button class="btn sm" data-wp="argoto" data-id="${esc(a.id)}" ${a.d == null ? "disabled" : ""}>📍</button>`;
    if (a.st === "wait") return SX.row(`data-wp="aredit" data-id="${esc(a.id)}"`, `<span class="ic">🆕</span>`, `${esc(a.th)}${a.en && a.en !== a.th ? ` / ${esc(a.en)}` : ""}`, `${esc(a.by)} เจอเมื่อ ${esc(when(a.at))} · ${esc(a.code)}`,
      `${go}<button class="btn sm p" data-wp="arok" data-id="${esc(a.id)}">อนุมัติ</button><button class="btn sm" data-wp="arno" data-id="${esc(a.id)}">ไม่ใช้</button><span class="ch">›</span>`);
    return SX.row(`data-wp="aredit" data-id="${esc(a.id)}"`, `<span class="ic">📍</span>`, `${esc(a.th)}${a.st === "no" ? ` <span class="wp-bp off">ไม่ใช้</span>` : ""}`,
      `${a.en ? `${esc(a.en)} · ` : ""}${rText(a)} · ไปเจอแล้ว ${a.n || 0} คน${a.st === "ok" ? `${a.paper === false ? " · ไม่ขึ้นกระดาษ" : ""}${a.pin === false ? " · ไม่ปักหมุด" : ""}` : ""}`, `${go}<span class="ch">›</span>`);
  }
  function arList() {
    const l = (X.areas || []).filter((a) => hit(a.th, a.en || "", a.code || "", a.by || "")), g = (st) => l.filter((a) => a.st === st), sec = (t, x) => (x.length ? `<div class="sec h">${t} (${x.length})</div>${x.map(arRow).join("")}` : "");
    return sec("🆕 รออนุมัติ", g("wait")) + sec("📍 ใช้อยู่", g("ok")) + sec("ไม่ใช้", g("no")) || `<div class="empty">${fq ? "ไม่พบสถานที่ชื่อนี้" : "ยังไม่มีสถานที่"}</div>`;
  }
  function arTab() {
    return `<div class="wp-tip">ผู้เล่นเดินไปเจอที่ใหม่ จะขึ้นที่ <b>รออนุมัติ</b> พร้อมชื่อแนะนำ · อนุมัติแล้วชื่อจะขึ้นบนกระดาษตอนเดินเข้า และปักหมุดบนแผนที่ให้คนที่เคยไปถึง</div>
      <div class="wp-chips"><span class="wp-chip on" data-wp="aradd">＋ ปักจุดตรงที่ฉันยืน</span></div>
      ${search("ค้นหาสถานที่ ไทยหรืออังกฤษ")}<div id="wp-list">${arList()}</div>`;
  }
  function arSheet(a) {
    const set = (o) => act("arSet", { id: a.id, ...o });
    SX.openSheet(`<h4>📍 ${esc(a.th)}</h4>
      ${a.st !== "ok" ? op("ok", "<b>อนุมัติ</b>", a.st === "wait" ? "ใช้ชื่อนี้ได้เลย หรือแก้ชื่อก่อน" : "เปิดกลับมาใช้") : ""}
      ${op("th", "ชื่อไทย", esc(a.th))}${op("en", "ชื่ออังกฤษ", esc(a.en || "ยังไม่มี"))}
      ${op("paper", "ขึ้นกระดาษตอนเดินเข้า", "", SX.sw(a.paper !== false, ""))}
      ${op("pin", "ปักหมุดบนแผนที่", "เห็นเฉพาะตัวละครที่เคยไปถึง", SX.sw(a.pin !== false, ""))}
      ${op("here", "ใช้จุดที่ฉันยืน", "ย้ายหมุดและจุดกลางมาตรงนี้")}
      ${op("r", "ระยะ", a.r > 0 ? `${a.r} ม. รอบจุด` : "ทั้งพื้นที่ของเกม")}
      ${a.st !== "no" ? op("no", "ไม่ใช้", "ไม่ขึ้นชื่อ ไม่ปักหมุด เปิดกลับได้ตลอด") : ""}
      ${a.code ? "" : op("del", "🗑 ลบจุดนี้", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "ok" || v === "no") { set({ st: v }); return; }
      if (v === "th" || v === "en") { SX.askText(v === "th" ? "ชื่อไทย" : "ชื่ออังกฤษ", a.code ? `รหัสของเกม: ${a.code}` : "", a[v] || "", (t) => { if (!t && v === "th") return false; set({ [v]: t || "" }); }, { value: a[v] || "", max: 40, ok: "บันทึก" }); return false; }
      if (v === "paper" || v === "pin") { set({ [v]: a[v] === false }); return; }
      if (v === "here") { set({ here: true }); return; }
      if (v === "r") { askNum(a.code ? "ระยะรอบจุด (0 = ทั้งพื้นที่ของเกม)" : "ระยะรอบจุด", a.r || 0, "เมตร", a.code ? 0 : 1, 500, (n) => set({ r: n })); return false; }
      if (v === "del") { SX.askText("ลบ", `ลบ "${a.th}"?`, null, () => act("arDel", { id: a.id }), { ok: "ลบ", danger: true }); return false; }
      return false;
    });
  }
  // ---------------- 👤 ผู้เล่น ----------------
  function ppTab() {
    if (pd && X.pdetail && X.pdetail.acc === pd) {
      const d = X.pdetail, has = new Set(d.ids);
      const rows = X.stations.filter((s) => s.floo).map((p) => SX.row("", `<span class="ic">🔥</span>`, esc(p.name), `${esc(p.cat || "เตาอื่น")}${houseTh(p.house) ? ` · เฉพาะ${esc(houseTh(p.house))}` : ""}${p.start ? " · ปลดล็อกตั้งแต่แรก" : ""}`, SX.sw(has.has(p.id) || !!p.start, `data-wp="ptog" data-id="${esc(p.id)}"`, !!p.start), false)).join("");
      return `<div class="wp-head"><button class="btn sm" data-wp="pback">‹ ทั้งหมด</button><b>👤 ${esc(d.name)}${SX.sub ? SX.sub(d.sub) : ""}</b><span class="wp-bp">${d.ids.filter((id) => { const s = stOf(id); return s && s.floo && s.on !== false; }).length} / ${X.total}</span></div>
        <div class="wp-chips"><span class="wp-chip on" data-wp="punlock" data-acc="${esc(d.acc)}" data-n="${esc(d.name)}">🔓 ปลดล็อกทุกที่</span><span class="wp-chip red" data-wp="preset" data-acc="${esc(d.acc)}" data-n="${esc(d.name)}">⟲ รีเซ็ตการค้นพบ</span></div>
        <div class="wp-tip">เปิด / ปิด สวิตช์ = ปลดล็อก / ล็อกทีละเตา</div>${rows || `<div class="empty">ยังไม่มีเตา</div>`}`;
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
      ${r("discoverM", "🧭", "รัศมีค้นพบ", "เดินเข้าใกล้เตาเท่านี้ = ปลดล็อก", `${s.discoverM} ม.`)}
      ${sw("hideLocked", "🙈", "ซ่อนที่ยังไม่ค้นพบ", "ปิด = ขึ้นเป็น ??? ให้รู้ว่ายังมีที่ให้หา", !!s.hideLocked)}
      ${sw("notifyFound", "🔔", "แจ้งเตือนตอนค้นพบ", "แถบกลางจอ", s.notifyFound !== false)}
      <div class="sec h">🌀 การวาร์ป</div>
      ${sw("mapTravel", "🗺️", "ผู้เล่นวาร์ปจากแผนที่ของเกมได้", "ปิด = ผู้เล่นดูแผนที่ได้อย่างเดียว แอดมินกดวาร์ปได้เสมอ", !!s.mapTravel)}
      ${r("useRangeM", "🔥", "ระยะกด Alt ที่เตา", "", `${s.useRangeM} ม.`)}
      ${SX.row(`data-nav-go="fprompt"`, `<span class="ic">🅵</span>`, "ปุ่มและระยะที่เสาวาร์ปของแอดมิน", "ตั้งที่หน้าป้าย F", `<span class="ch">›</span>`)}
      ${r("hereM", "📍", "ระยะ \"คุณอยู่ที่นี่\"", "อยู่ใกล้สถานที่ที่ปักไว้เท่านี้ = วาร์ปไปที่นั่นไม่ได้", `${s.hereM} ม.`)}
      ${r("cooldownSec", "⏱", "คูลดาวน์วาร์ป", "", `${s.cooldownSec} วิ`)}
      ${sw("fx", "✨", "ควันวิเศษตอนวาร์ป", "คนรอบข้างเห็นตอนหาย / โผล่", s.fx !== false)}
      <div class="sec h">👁 ป้าย</div>
      ${X.look.fromProps ? r("", "👁", "ระยะมองเห็นป้ายสถานี", "ตั้งที่ 🪑 พร็อพ › ⚙️ ตั้งค่า › 👁 ระยะมองเห็นป้าย", `${X.look.rangeM} ม.`) : r("labelM", "👁", "ระยะมองเห็นป้ายสถานี", "ใช้ค่านี้เพราะยังไม่มี Portkey_Props v1.6.6+", `${s.labelM} ม.`)}
      ${r("streamRangeM", "📡", "ระยะโหลดพร็อพของสถานี", "", `${s.streamRangeM} ม.`)}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "วาร์ป"</div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="wpg">${tabs()}${banner()}${tab === "ad" ? adTab() : tab === "ar" ? arTab() : tab === "pp" ? ppTab() : tab === "set" ? setTab() : flTab()}</div>`;
  }
  // ---------------- คลิก ----------------
  function click(e) {
    const el = e.target.closest("[data-wp]");
    if (!el || el.disabled) return !!e.target.closest(".wpg");
    const d = el.dataset, a = d.wp;
    if (a === "tab") { tab = d.v; fq = ""; pick = false; sel.clear(); SX.renderAll(); return true; }
    if (a === "testoff") { act("settings", { testAll: false }); return true; }
    if (a === "fladd") { SX.askText("ปักเตาตรงที่ฉันยืน", "ยืนหน้าเตาแล้วตั้งชื่อ", "เช่น เตาหน้าปราสาท", (t) => { if (!t) return false; act("stAdd", { look: "label", floo: true, name: t }); }, { max: 30, ok: "ปักเตา" }); return true; }
    if (a === "flgone") { goneSheet(); return true; }
    if (a === "pick") { pick = !pick; sel.clear(); SX.renderAll(); return true; }
    if (a === "pickall") { for (const s of listOf(tab === "fl")) sel.add(s.id); SX.renderAll(); return true; }
    if (a === "picknone") { sel.clear(); SX.renderAll(); return true; }
    if (a === "stpick") { if (sel.has(d.id)) sel.delete(d.id); else sel.add(d.id); SX.renderAll(); return true; }
    if (a === "bulk") {
      const ids = X.stations.filter((s) => sel.has(s.id)).map((s) => s.id), go = () => { act("stBulk", { ids, do: d.v }); sel.clear(); pick = false; SX.renderAll(); };
      if (d.v === "del") SX.askText("ลบหลายจุด", `ลบ ${ids.length} จุดที่เลือก?`, null, go, { ok: "ลบ", danger: true }); else go();
      return true;
    }
    if (a === "stadd") { SX.askText(`วางเสาแอดมิน ${LOOK[d.v][0]} ${LOOK[d.v][1]}`, "ชื่อเสา (ขึ้นบนป้ายลอย)", "เช่น จุดวาร์ปทีมงาน", (t) => { act("stAdd", { look: d.v, name: t || "จุดวาร์ปแอดมิน" }); }, { max: 30, ok: "วาง" }); return true; }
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
    if (a === "aradd") { SX.askText("จุดใหม่ (ตรงที่คุณยืน)", "ชื่อไทย", "เช่น ริมทะเลสาบ", (t) => { if (!t) return false; act("arAdd", { th: t }); }, { max: 40, ok: "เพิ่ม" }); return true; }
    if (a === "arok" || a === "arno") { e.stopPropagation(); act("arSet", { id: d.id, st: a === "arok" ? "ok" : "no" }); return true; }
    if (a === "argoto") { e.stopPropagation(); act("arGoto", { id: d.id }); return true; }
    if (a === "aredit") { const x = arOf(d.id); if (x) arSheet(x); return true; }
    if (a === "popen") { pd = d.acc; SX.get(ID); return true; }
    if (a === "pback") { pd = ""; SX.get(ID); SX.renderAll(); return true; }
    if (a === "ptog") { act("pToggle", { acc: pd, place: d.id }); return true; }
    if (a === "punlock") { SX.askText("ปลดล็อกทุกที่", `ให้ ${d.n} วาร์ปได้ทุกที่?`, null, () => act("pUnlockAll", { acc: d.acc }), { ok: "ปลดล็อก" }); return true; }
    if (a === "preset") { SX.askText("รีเซ็ตการค้นพบ", `ล้างสถานที่ที่ ${d.n} ค้นพบทั้งหมด? (ต้องเดินหาใหม่)`, null, () => act("pReset", { acc: d.acc }), { ok: "รีเซ็ต", danger: true }); return true; }
    if (a === "sw") { const k = d.v, s = X.settings; act("settings", { [k]: k === "testAll" || k === "hideLocked" || k === "mapTravel" ? !s[k] : s[k] === false }); return true; }
    if (a === "set") {
      const s = X.settings, k = d.v;
      const map = { discoverM: ["รัศมีค้นพบ", 1, 500, "เมตร"], useRangeM: ["ระยะกด Alt ที่เตา", 1, 20, "เมตร"], hereM: ["ระยะ \"คุณอยู่ที่นี่\"", 0, 500, "เมตร"], cooldownSec: ["คูลดาวน์วาร์ป", 0, 3600, "วินาที"], labelM: ["ระยะมองเห็นป้ายสถานี", 1, 200, "เมตร"], streamRangeM: ["ระยะโหลดพร็อพ", 10, 2000, "เมตร"] };
      if (map[k]) { const [t, lo, hi, u] = map[k]; askNum(t, s[k], u, lo, hi, (n) => act("settings", { [k]: n })); }
      return true;
    }
    return true;
  }
  function input(e) {
    if (e.target.id === "wp-fq") { fq = e.target.value; const l = document.getElementById("wp-list"); if (l) l.innerHTML = tab === "ad" ? adList() : tab === "ar" ? arList() : flList(); return true; }
    if (e.target.id === "wp-pq") { pq = e.target.value; clearTimeout(pqTimer); pqTimer = setTimeout(() => SX.get(ID), 300); return true; }
    return false;
  }
  SX.registerPage(ID, {
    render, click, input,
    opts: () => ({ q: pq, pd }),
    data(d) {
      const typing = document.activeElement && ["wp-pq", "wp-fq"].includes(document.activeElement.id);
      X = d; return !typing;
    },
  });
})();
