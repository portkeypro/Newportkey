// =====================================================================
// Portkey_Treasure v1.6.2: หน้า 🗺️ ล่าสมบัติ ในเมนู ADMIN (sixski-admin v1.9.0+)
// 📍 จุดซ่อน · 💰 รางวัล · 🛒 ราคา + ร้าน · ⚙️ กับดัก เคอร์ฟิว เขตปลอดภัย ลองหีบ
// =====================================================================
(() => {
  const ID = "treasure";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "spots", seen = "", all = false, asked = "", askedAt = 0, goAt = 0, step = 25; // all = กดดูทุกจุดทั้งที่ยืนใกล้หีบ
  const TABS = [["spots", "📍 จุดซ่อน"], ["loot", "💰 รางวัล"], ["shop", "🛒 ราคา + ร้าน"], ["set", "⚙️ ตั้งค่า"]];
  const SET = [
    ["trailSec", "รอยเท้านำทางอยู่นาน", "วินาที", 3, 30], ["rareWaitSec", "แผนที่หายาก รอก่อนกด V ใหม่", "วินาที", 0, 300],
    ["midEpicPct", "แผนที่ชั้นดี โอกาสได้หีบ Epic (ที่เหลือ = Rare)", "%", 0, 100],
    ["trapPct", "โอกาสเจอกับดัก", "%", 0, 100], ["biteDmgPct", "มิมิคงับ ลดเลือด", "% ของเลือดเต็ม", 0, 90], ["fightMin", "เวลาสู้มิมิค", "นาที", 1, 60],
    ["poisonPct", "พิษ ลดเลือดทุก 3 วิ", "% ของเลือดเต็ม", 0, 50], ["poisonSec", "พิษอยู่นาน", "วินาที", 3, 300], ["poisonRangeM", "ควันพิษโดนคนในระยะ", "ม.", 1, 30],
    ["openRangeM", "ยืนใกล้หีบแค่ไหนถึงร่ายเปิดได้ (แบบใช้คาถา)", "ม.", 2, 20], ["alertRangeM", "แจ้งเตือนคนรอบหีบ Epic / Legendary", "ม.", 0, 2000],
    ["minRunM", "ต้องหนีห่างจากหีบอย่างน้อย", "ม.", 0, 2000], ["bundleMin", "ห่อบนพื้นอยู่นาน", "นาที", 1, 120],
  ];
  const CLOCK = [["clockRangeM", "เริ่มดังเมื่อห่างหีบ", "ม.", 20, 1000], ["clockVol", "ความดัง", "%", 0, 100]];
  const COLORS = [["#ffcd6e", "ทองอ่อน"], ["#7fd4ff", "ฟ้า"], ["#8df59a", "เขียว"], ["#c9a0ff", "ม่วง"], ["#ff8f7a", "แดง"], ["#ffffff", "ขาว"]];
  const dot = (c) => `<i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${esc(c)};border:1px solid rgba(0,0,0,.45);margin-right:6px;vertical-align:-1px"></i>`;
  const btn = (a, id, label, cls, extra) => `<button class="btn sm ${cls || ""}" data-trs="${a}" data-id="${esc(id)}" ${extra || ""}>${label}</button>`;
  const typeName = (t) => (t === "both" ? "ทุกแบบ" : (X.types.find((x) => x[0] === t) || [t, t])[1]);
  const kindName = (k) => (k === "random" ? "สุ่มชนิดหีบ" : (X.kinds.find((x) => x[0] === k) || [k, k])[1]);
  const itemName = (id) => { const i = X.items.find((x) => x.id === id); return i ? i.label : id; };

  /** จุดที่กำลังแก้: ที่กดขยับไว้ก่อน ไม่มี = หีบที่ยืนใกล้ (เว้นแต่กดดูทุกจุด) */
  const current = () => (tab !== "spots" || !X ? null : X.spots.find((s) => s.id === (X.edit ? X.edit.id : all ? "" : X.near)) || null);
  const V = {
    /** หน้าของหีบที่ยืนใกล้ใบเดียว: ขยับ หมุน แนบพื้น บันทึก ลบ */
    one(s) {
      const E = X.edit && X.edit.id === s.id ? X.edit : null, dis = E && E.dirty ? "" : "disabled";
      const m = (to, label) => `<button class="btn sm" data-trs="move" data-id="${to}" ${E ? "" : "disabled"}>${label}</button>`;
      return `<div class="sec h">📦 ${esc(s.name)}</div>
        <div class="trs-tip">หีบตัวอย่างอยู่ตรงจุดจริง · หน้า / หลัง / ซ้าย / ขวา นับจากทิศที่ตัวคุณหัน${s.busy ? "<br>มีคนล่าหีบนี้อยู่ ที่แก้จะมีผลรอบถัดไป" : ""}</div>
        <div class="trs-chips">${[5, 25, 100].map((n) => `<span class="trs-chip ${step === n ? "on" : ""}" data-trs="step" data-v="${n}">ทีละ ${n} ซม.</span>`).join("")}</div>
        <div class="trs-pad">${m("turnL", "↺ หมุน")}${m("front", "↑ ไปหน้า")}${m("turnR", "หมุน ↻")}${m("left", "← ซ้าย")}${m("back", "↓ ถอยหลัง")}${m("right", "ขวา →")}${m("up", "⤒ ขึ้น")}<button class="btn sm" data-trs="ground" ${E ? "" : "disabled"}>วางแนบพื้น</button>${m("down", "⤓ ลง")}</div>
        <div class="trs-pad"><button class="btn p" data-trs="moveSave" ${dis}>💾 บันทึก</button><button class="btn" data-trs="moveReset" ${dis}>ยกเลิก</button><button class="btn d" data-trs="spotDel" data-id="${esc(s.id)}">🗑 ลบหีบใบนี้</button></div>
        <div class="trs-chips"><span class="trs-chip" data-trs="all">ดูทุกจุด</span></div>`;
    },
    spots() {
      const cur = current(); if (cur) return V.one(cur);
      const by = X.near && X.spots.find((s) => s.id === X.near);
      const rows = X.spots.map((s) => SX.row("", `<span class="ic">${s.on ? "📍" : "🚫"}</span>`, esc(s.name),
        `${esc(typeName(s.type))}${X.openWith === "spell" ? ` · ${esc(kindName(s.kind))}` : ""}${s.on ? "" : " · ปิดอยู่"}${s.busy ? " · มีคนล่าอยู่" : ""}${s.d != null ? ` · ห่าง ${s.d} ม.` : ""}<br>${s.clue ? esc(s.clue) : "ยังไม่มีคำใบ้"}`,
        btn("spot", s.id, "✎") + btn("moveGo", s.id, "↔️ ขยับ") + btn("spotGo", s.id, "📍") + btn("spotDel", s.id, "🗑", "d"), false)).join("");
      const who = X.hunting.map((h) => `${esc(h.name)}${h.sub ? ` (${esc(h.sub)})` : ""} → ${esc(h.spot)}`).concat(X.carrying.map((c) => `${esc(c.name)}${c.sub ? ` (${esc(c.sub)})` : ""} หิ้วสมบัติ ${esc(c.grade)}`)).join("<br>");
      return `<div class="trs-tip">ไปยืนตรงที่อยากให้หีบโผล่แล้วกดเพิ่ม · แผนที่หายากรอยเท้าจางและไม่บอกระยะ ควรใส่คำใบ้</div>
        <div class="trs-chips"><span class="trs-chip on" data-trs="spotAdd">＋ จุดใหม่ ตรงที่ฉันยืน</span>${by ? `<span class="trs-chip" data-trs="one">📦 หีบตรงหน้า: ${esc(by.name)}</span>` : ""}</div>
        ${rows || `<div class="empty">ยังไม่มีจุดซ่อน · ผู้เล่นเปิดแผนที่ยังไม่ได้</div>`}
        ${who ? `<div class="sec h">🏃 กำลังเล่น</div><div class="trs-tip">${who}</div>` : ""}`;
    },
    loot() {
      return X.gradeNames.map(([g, name, type]) => {
        const G = X.grades[g], sum = X.gradeNames.filter((x) => x[2] === type).reduce((n, x) => n + X.grades[x[0]].weight, 0);
        return `<div class="sec h">${esc(name)} · ${esc(typeName(type))}</div>
          ${SX.row("", `<span class="ic">🎲</span>`, "น้ำหนักสุ่ม", `${G.weight} (โอกาสจริง ${sum ? Math.round((G.weight / sum) * 100) : 0}%)`, btn("weight", g, "✎"), false)}
          ${SX.row("", `<span class="ic">💰</span>`, "เงิน", `${G.min}–${G.max} ${esc(X.currency)}`, btn("min", g, "ต่ำสุด") + btn("max", g, "สูงสุด"), false)}
          ${G.items.map((i) => SX.row("", `<span class="ic">🎁</span>`, esc(itemName(i.id)), `x${i.n} · โอกาส ${i.chance}%`, btn("item", g, "✎", "", `data-item="${esc(i.id)}"`) + btn("itemDel", g, "🗑", "d", `data-item="${esc(i.id)}"`), false)).join("")}
          <div class="trs-chips"><span class="trs-chip" data-trs="itemAdd" data-id="${g}">＋ ไอเทมในหีบ</span></div>`;
      }).join("");
    },
    shop() {
      return X.types.map(([t, name]) => `<div class="sec h">${esc(name)}</div>
        ${SX.row("", `<span class="ic">💰</span>`, "ราคา", `${X.prices[t]} ${esc(X.currency)}`, btn("price", t, "✎"), false)}
        ${!X.shops ? `<div class="trs-warn">⚠️ ไม่พบ Portkey_Shop</div>` : X.shops.map((s) => SX.row("", `<span class="ic">🏪</span>`, esc(s.name), s.sell[t] === null ? "ไม่ได้ขาย" : `ขายอยู่ ราคา ${s.sell[t]}`, btn("sell", s.id, s.sell[t] === null ? "วางขาย" : "เอาออก", s.sell[t] === null ? "p" : "d", `data-type="${t}" data-on="${s.sell[t] === null ? 1 : 0}"`), false)).join("") || `<div class="empty">ยังไม่มีร้าน · สร้างที่หน้าร้านค้าก่อน</div>`}`).join("");
    },
    set() {
      const row = (k, label, val, unit) => SX.row("", `<span class="ic">⚙️</span>`, esc(label), `${val} ${esc(unit)}`, btn("set", k, "✎"), false);
      const L = X.lid;
      return `<div class="sec h">🔓 วิธีเปิดหีบ</div>
        <div class="trs-chips">${[["f", "กด F เปิดได้เลย"], ["spell", "ต้องใช้คาถา"]].map(([k, l]) => `<span class="trs-chip ${X.openWith === k ? "on" : ""}" data-trs="openWith" data-v="${k}">${l}</span>`).join("")}</div>
        <div class="trs-tip">มีผลกับแผนที่ใบถัดไป</div>
        <div class="sec h">🌙 เคอร์ฟิว (เวลาในเกม)</div>${row("from", "เริ่ม", X.curfew.from, "น.")}${row("to", "จบ", X.curfew.to, "น.")}
        <div class="trs-tip">${X.curfewNow === null ? "⚠️ อ่านเวลาในเกมไม่ได้ แผนที่หายากเปิดไม่ได้" : X.curfewNow ? `ตอนนี้เป็นเคอร์ฟิว เหลืออีก ${Math.ceil(X.curfewNow / 60)} นาทีจริง` : "ตอนนี้ไม่ใช่เคอร์ฟิว"}</div>
        <div class="sec h">⏳ คูลดาวน์แผนที่ (0 = ไม่ต้องรอ)</div>${X.types.map(([t, n]) => row(`mapWait_${t}`, n, X.mapWaitMin[t], "นาที")).join("")}
        <div class="trs-tip">ผู้เล่นแต่ละตัวละครต้องรอก่อนกดใช้แผนที่ใบต่อไป นับจากตอนกดใช้ · ธรรมดากับหายากนับแยกกัน</div>
        <div class="sec h">👣 หีบโผล่เมื่อผู้เล่นเข้าใกล้</div>${X.types.map(([t, n]) => row(`scramble_${t}`, n, X.scramble[t], "ม.")).join("")}
        <div class="sec h">⏱️ เสียงนาฬิกา ยิ่งใกล้หีบยิ่งถี่</div>
        <div class="trs-chips">${[[1, "เปิดเสียง"], ["", "ปิดเสียง"]].map(([v, l]) => `<span class="trs-chip ${X.clockOn === !!v ? "on" : ""}" data-trs="clockOn" data-v="${v}">${l}</span>`).join("")}</div>
        ${CLOCK.map(([k, l, u]) => row(k, l, X[k], u)).join("")}
        <div class="sec h">🎨 สีรอยเท้า</div>
        <div class="trs-chips">${COLORS.map(([c, l]) => `<span class="trs-chip ${X.stepColor === c ? "on" : ""}" data-trs="stepColor" data-v="${c}">${dot(c)}${l}</span>`).join("")}<span class="trs-chip ${COLORS.some((x) => x[0] === X.stepColor) ? "" : "on"}" data-trs="stepOther">${COLORS.some((x) => x[0] === X.stepColor) ? "" : dot(X.stepColor)}สีอื่น…</span></div>
        <div class="trs-tip">ดูสีจริงได้ด้วยแชต <code>/treasurecheck</code></div>
        <div class="sec h">⚔️ เข็มทิศ กับดัก และการหนี</div>${SET.map(([k, l, u]) => row(k, l, X[k], u)).join("")}
        <div class="sec h">👹 มอนที่โผล่ตอนเจอมิมิค</div>${X.gradeNames.map(([g, n]) => row(`mob_${g}`, n, esc(X.mobs[g]), "")).join("")}
        <div class="sec h">🏰 เขตปลอดภัยเพิ่มเติม</div><div class="trs-tip">ปราสาทและฮอกส์มี้ดเป็นเขตปลอดภัยอยู่แล้ว · เช็กตรงที่ยืนด้วยแชต <code>/treasurecheck</code></div>
        <div class="trs-chips"><span class="trs-chip" data-trs="zoneAdd">＋ เขตใหม่ ตรงที่ฉันยืน (รัศมี 30 ม.)</span></div>
        ${X.zones.map((z) => SX.row("", `<span class="ic">🏰</span>`, esc(z.name), `รัศมี ${z.r} ม.${z.d != null ? ` · ห่าง ${z.d} ม.` : ""}`, btn("zoneName", z.id, "ชื่อ") + btn("zoneR", z.id, "รัศมี") + btn("zoneDel", z.id, "🗑", "d"), false)).join("")}
        <div class="sec h">🧰 ลองหีบตรงหน้า (ฝาเปิดใน 3 วิ)</div>
        <div class="trs-chips">${X.gradeNames.map(([g, n]) => `<span class="trs-chip" data-trs="lid" data-k="grade" data-v="${g}">ลองหีบ ${esc(n)}</span>`).join("")}</div>
        <div class="trs-tip">ฝา: ${L.on ? "แสดง" : "ซ่อน"} · สูง ${L.z} · หน้าหลัง ${L.fwd} · องศาเปิด ${L.open}</div>
        <div class="trs-chips">${[["z", 5, "ฝาขึ้น 5"], ["z", -5, "ฝาลง 5"], ["fwd", 5, "ฝาไปหน้า 5"], ["fwd", -5, "ฝาไปหลัง 5"], ["open", 15, "องศา +15"], ["open", -15, "องศา -15"], ["on", L.on ? "" : 1, L.on ? "ซ่อนฝา" : "แสดงฝา"], ["reset", 1, "คืนค่าเดิม"]].map(([k, v, l]) => `<span class="trs-chip" data-trs="lid" data-k="${k}" data-v="${v}">${l}</span>`).join("")}</div>`;
    },
  };
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="trs">${X.bag ? "" : `<div class="trs-warn">⚠️ ไม่พบ Portkey_Bag · ระบบล่าสมบัติใช้ไม่ได้จนกว่าจะเปิด</div>`}
      <div class="trs-chips">${TABS.map(([k, l]) => `<span class="trs-chip ${tab === k ? "on" : ""}" data-trs="tab" data-id="${k}">${l}</span>`).join("")}</div>
      ${V[tab]()}<div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "ล่าสมบัติ" · v${esc(X.version)}</div></div>`;
  }
  function askNum(title, cur, unit, lo, hi, fn) { SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!String(v).trim() || !Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" }); }
  function askName(title, cur, max, fn) { SX.askText(title, `ไม่เกิน ${max} ตัว`, cur, (t) => { if (!t.trim()) return false; fn(t.trim()); }, { value: cur, max, ok: "บันทึก" }); }
  function editSpot(s) {
    const op = (k, l, v) => `<div class="op" data-pick="${k}"><div>${l}${v !== undefined ? `<small style="display:block;color:var(--t8d8d94, #8d8d94)">${esc(v)}</small>` : ""}</div><span class="ch">›</span></div>`;
    SX.openSheet(`<h4>📍 ${esc(s.name)}</h4>${op("name", "ชื่อ (แอดมินเห็นคนเดียว)", s.name)}${op("clue", "คำใบ้บนแผนที่", s.clue || "ยังไม่มี")}${op("type", "ใช้กับแผนที่", typeName(s.type))}${X.openWith === "spell" ? op("kind", "ชนิดหีบ", kindName(s.kind)) : ""}
      ${op("on", s.on ? "🚫 ปิดจุดนี้" : "✅ เปิดจุดนี้")}${op("here", "📍 ย้ายมาตรงที่ฉันยืน")}${op("test", "🧪 ลองเล่นจุดนี้ (ไม่ใช้แผนที่)")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      const set = (d) => act("spotEdit", { id: s.id, ...d });
      if (v === "name") { askName("ชื่อจุด", s.name, 30, (t) => set({ name: t })); return false; }
      if (v === "clue") { SX.askText("คำใบ้บนแผนที่", "ไม่เกิน 160 ตัว", s.clue, (t) => { set({ clue: t.trim() }); }, { value: s.clue, max: 160, ok: "บันทึก" }); return false; }
      if (v === "type") { SX.pickList("ใช้กับแผนที่", [["both", "ทุกแบบ"], ...X.types], s.type, (t) => set({ type: t })); return false; }
      if (v === "kind") { SX.pickList("ชนิดหีบ", [["random", "สุ่มชนิดหีบ"], ...X.kinds], s.kind, (k) => set({ kind: k })); return false; }
      if (v === "test") { SX.pickList("ลองแบบไหน", [["", "สุ่มเหมือนจริง"], ["none", "ไม่มีกับดัก"], ["mimic", "เจอมิมิค"], ["curse", "เจอคำสาป"]], "", (t) => act("spotTest", { id: s.id, trap: t })); return false; }
      if (v === "on") { set({ on: !s.on }); return; }
      if (v === "here") { set({ here: true }); return; }
      return false;
    });
  }
  const editItem = (grade, id, cur) => askNum(`${itemName(id)}: จำนวน`, cur.n, "ชิ้น", 1, 999, (n) => { setTimeout(() => askNum(`${itemName(id)}: โอกาสได้`, cur.chance, "%", 0, 100, (c) => act("itemSet", { grade, id, n, chance: c })), 0); });
  const C = {
    tab(d) { tab = d.id; SX.renderAll(); },
    move(d) { act("move", { to: d.id, step }); },
    step(d) { step = Number(d.v); SX.renderAll(); },
    ground() { act("moveGround", {}); },
    moveSave() { act("moveSave", {}); },
    moveReset() { act("moveReset", {}); },
    moveGo(d) { all = false; asked = d.id; askedAt = goAt = Date.now(); act("moveGo", { id: d.id }); },
    all() { all = true; asked = ""; act("moveEnd", {}); },
    one() { all = false; begin(); SX.renderAll(); },
    spotAdd() { act("spotAdd", {}); },
    spot(d) { const s = X.spots.find((x) => x.id === d.id); if (s) editSpot({ ...s }); },
    spotGo(d) { act("spotGo", { id: d.id }); },
    spotDel(d) { const s = X.spots.find((x) => x.id === d.id); SX.askText("ลบจุดซ่อน", `ลบ "${s ? s.name : ""}"?`, null, () => act("spotDel", { id: d.id }), { ok: "ลบ", danger: true }); },
    weight(d) { askNum("น้ำหนักสุ่ม", X.grades[d.id].weight, "", 0, 100, (n) => act("grade", { grade: d.id, weight: n })); },
    min(d) { askNum("เงินต่ำสุด", X.grades[d.id].min, X.currency, 0, 1e7, (n) => act("grade", { grade: d.id, min: n })); },
    max(d) { askNum("เงินสูงสุด", X.grades[d.id].max, X.currency, 0, 1e7, (n) => act("grade", { grade: d.id, max: n })); },
    itemAdd(d) { SX.pickList("ไอเทมในหีบ", X.items.map((i) => [i.id, `${i.icon || ""} ${i.label}`, i.id]), "", (id) => { setTimeout(() => editItem(d.id, id, { n: 1, chance: 10 }), 0); }); },
    item(d) { const i = X.grades[d.id].items.find((x) => x.id === d.item); if (i) editItem(d.id, i.id, i); },
    itemDel(d) { act("itemDel", { grade: d.id, id: d.item }); },
    price(d) { askNum(`ราคา${typeName(d.id)}`, X.prices[d.id], X.currency, 0, 1e7, (n) => act("price", { type: d.id, price: n })); },
    sell(d) { act("sell", { shop: d.id, type: d.type, on: d.on === "1" }); },
    set(d) {
      const k = d.id;
      if (k === "from" || k === "to") return askNum(k === "from" ? "เคอร์ฟิวเริ่ม" : "เคอร์ฟิวจบ", X.curfew[k], "น.", 0, 23, (n) => act("settings", { [k]: n }));
      if (k.startsWith("mapWait_")) return askNum("คูลดาวน์แผนที่", X.mapWaitMin[k.slice(8)], "นาที", 0, 10080, (n) => act("settings", { [k]: n }));
      if (k.startsWith("scramble_")) return askNum("หีบโผล่เมื่อเข้าใกล้", X.scramble[k.slice(9)], "ม.", 5, 300, (n) => act("settings", { [k]: n }));
      if (k.startsWith("mob_")) return askName("รหัสมอนของเกม (อังกฤษ)", X.mobs[k.slice(4)], 60, (t) => act("settings", { [k]: t }));
      const s = SET.concat(CLOCK).find((x) => x[0] === k); if (s) askNum(s[1], X[k], s[2], s[3], s[4], (n) => act("settings", { [k]: n }));
    },
    clockOn(d) { act("settings", { clockOn: !!d.v }); },
    stepColor(d) { act("settings", { stepColor: d.v }); },
    stepOther() { SX.askText("สีรอยเท้า", "รหัสสี เช่น #ffcd6e", X.stepColor, (v) => { const c = `#${v.trim().replace(/^#/, "")}`; if (!/^#[0-9a-f]{6}$/i.test(c)) { SX.toast("รหัสสีไม่ถูกต้อง ต้องเป็น # ตามด้วย 6 ตัว", false); return false; } act("settings", { stepColor: c }); }, { value: X.stepColor, max: 7, ok: "บันทึก" }); },
    openWith(d) { act("settings", { openWith: d.v }); },
    zoneAdd() { act("zoneAdd", {}); },
    zoneName(d) { const z = X.zones.find((x) => x.id === d.id); if (z) askName("ชื่อเขต", z.name, 30, (t) => act("zoneEdit", { id: z.id, name: t })); },
    zoneR(d) { const z = X.zones.find((x) => x.id === d.id); if (z) askNum("รัศมีเขต", z.r, "ม.", 3, 500, (n) => act("zoneEdit", { id: z.id, r: n })); },
    zoneDel(d) { const z = X.zones.find((x) => x.id === d.id); SX.askText("ลบเขตปลอดภัย", `ลบ "${z ? z.name : ""}"?`, null, () => act("zoneDel", { id: d.id }), { ok: "ลบ", danger: true }); },
    lid(d) { act("lid", { [d.k]: d.k === "grade" ? d.v : d.k === "on" || d.k === "reset" ? !!d.v : Number(d.v) }); },
  };
  // ยืนใกล้หีบ = เริ่มแสดงหีบตัวอย่างให้เอง (ขอครั้งเดียวต่อใบ)
  function begin() {
    if (!X.near) all = false;
    // เดินออกจากหีบที่ไม่ได้แก้ค้างไว้ = กลับหน้ารวม หรือเปลี่ยนไปใบที่ยืนใกล้ (เพิ่งวาร์ปมา รอตำแหน่งใหม่ก่อน)
    if (X.edit && !X.edit.dirty && X.near !== X.edit.id && Date.now() - goAt > 6000) { X.edit = null; asked = ""; if (!X.near) return act("moveEnd", {}); }
    const s = current(); if (!s || X.edit || (asked === s.id && Date.now() - askedAt < 4000)) return;
    asked = s.id; askedAt = Date.now(); act("moveStart", { id: s.id });
  }
  // เดินไปหีบอื่นทั้งที่เปิดเมนูอยู่ก็เปลี่ยนตาม · ปิดเมนู = หยุดถาม เซิร์ฟเก็บหีบตัวอย่างเอง
  setInterval(() => {
    if (!X || SX.S.page !== ID) return;
    if (tab === "spots") SX.get(ID); else if (X.edit) { X.edit = null; asked = ""; act("moveEnd", {}); }
  }, 2000);
  function click(e) {
    const el = e.target.closest("[data-trs]"); if (!el || el.disabled) return !!e.target.closest(".trs");
    const f = C[el.dataset.trs]; if (f && X) f(el.dataset);
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) {
    // ข้อมูลเดิม = ไม่วาดใหม่ (ไม่นับเวลาที่เดินเองทุกวินาที)
    const k = JSON.stringify({ ...d, curfewNow: d && d.curfewNow === null ? null : d && d.curfewNow ? Math.ceil(d.curfewNow / 60) : 0 }), same = k === seen;
    X = d; seen = k; if (X) begin(); return !same;
  } });
})();
