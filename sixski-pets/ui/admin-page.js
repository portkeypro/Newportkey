// =====================================================================
// sixski-pets v1.9.0 (เพิ่ม 🥚 ไข่ + สัตว์คู่ใจ) · v1.5.0: หน้า 🐾 สัตว์เลี้ยง ในเมนู ADMIN (sixski-admin v1.9.0+)
// แท็บ: 🐾 กำลังเลี้ยง · 🏡 ฟาร์ม (NPC + ชนิด/ราคา/เวลา) · 📍 เขตเลี้ยง · 🌿 สัตว์ป่า · ⚙️ ตั้งค่า
// =====================================================================
(() => {
  const ID = "pets";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const icon = (s) => (s && s.img ? `<img class="pi" src="${esc(s.img)}" alt="">` : esc(s && s.em)); // v1.4.0 รูปสัตว์ (ไม่มีรูป = อีโมจิ)
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "raise", wildSp = "", wildBaby = false, wildN = 1;
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const STAGE = ["⏸ รอให้อาหาร รอบ 1", "🌱 กำลังโต", "⏸ รอให้อาหาร รอบ 2", "🌱 กำลังโต", "✅ โตแล้ว"];
  const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} น.` : ""}` : `${m} นาที`);

  // v1.11.0 วาง ย้าย ลบ NPC ร้าน อยู่ที่หน้า 🏪 ร้านค้า (Portkey_Shop 1.7.0+) · หน้านี้เหลือชนิดและราคา
  const center = () => !!(SX.shopCenter && SX.sees && SX.sees("shop"));
  function takeOpen() {
    const w = SX.openShop, n = w && w.ext === ID ? X.npcs.find((x) => x.id === w.id) : null;
    if (!n) return;
    SX.openShop = null; tab = "farm";
    setTimeout(() => npcEdit({ ...n, buys: [...(n.buys || [])] }), 0);
  }
  function tabs() {
    const T = [["raise", `🐾 กำลังเลี้ยง (${X.raising.length})`, P("petsManage")], ["farm", "🏡 ฟาร์ม", P("petsFarm")], ["zones", `📍 เขตเลี้ยง (${(X.zones || []).length})`, P("petsFarm")], ["wild", `🌿 สัตว์ป่า (${X.wild.length})`, P("petsWild")], ["settings", "⚙️ ตั้งค่า", P("petsSettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "raise";
    return `${SX.links ? SX.links([["shop", "🏪 ไปหน้าร้านค้า"]]) : ""}<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pt="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function raiseTab() {
    const rows = X.raising.map((r) => SX.row("", `<span class="ic">${icon(r)}</span>`, `${esc(r.th)} <span class="mu" style="font-weight:500">ของ [${esc(r.sid)}] ${esc(r.player)}</span>`,
      `${STAGE[r.stage] || ""} · ${r.pct}%${r.leftMin != null ? ` · ตายใน ${r.leftMin} นาที (🥕${r.food ? "✔" : "✖"} 💧${r.water ? "✔" : "✖"})` : ""}${r.out ? "" : " · ยังไม่โผล่"}`,
      `<button class="btn sm d" data-pt="kill" data-sid="${esc(r.sid)}">ลบ</button>`, false)).join("");
    return `<div class="sec"><span class="grow">ผู้เล่นออนไลน์ที่กำลังเลี้ยงสัตว์${X.offlineRaising > 0 ? ` · ออฟไลน์อีก ${X.offlineRaising} คน (เวลาหยุดนับ)` : ""}</span><button class="btn sm" data-pt="reload">↻</button></div>
      ${compList()}
      ${rows || `<div class="empty">ยังไม่มีใครเลี้ยงสัตว์<br><span class="mu">ผู้เล่นซื้อลูกสัตว์ที่ NPC 🏡 แล้วคลิกขวาในกระเป๋า F5 > ปล่อยออกมาเลี้ยง</span></div>`}`;
  }
  function compList() {  // v1.9.0
    const L = (X.comp && X.comp.list) || [];
    if (!L.length) return "";
    return `<div class="sec">🐾 สัตว์คู่ใจของผู้เล่นออนไลน์ (${L.length} · ทั้งหมด ${X.comp.total})</div>` + L.map((c) => SX.row("", `<span class="ic">${icon(c)}</span>`, `${esc(c.name)} <span class="mu" style="font-weight:500">ลูก${esc(c.th)} ของ [${esc(c.sid)}] ${esc(c.player)}</span>`,
      `${esc(c.mood)} ${c.happy}% · 💞 Lv ${c.lv}${c.out ? "" : " · อยู่ในสมุด"}`, `<button class="btn sm d" data-pt="compKill" data-sid="${esc(c.sid)}">ลบ</button>`, false)).join("") + `<div class="sec">ลูกสัตว์ที่ซื้อมาเลี้ยงขาย</div>`;
  }
  function farmTab() {
    const npcRows = X.npcs.map((n) => SX.row("", `<span class="ic">${n.kind === "buyer" ? "💰" : "🏡"}</span>`, esc(n.name),
      `${n.kind === "buyer" ? `รับซื้อ: ${n.buys && n.buys.length ? n.buys.length + " ชนิด" : "ทุกชนิด"}` : "ร้านขาย"} · ${esc(n.lookName)}${n.d != null ? ` · ${n.d} ม.` : ""}`,
      `<button class="btn sm" data-pt="npcEdit" data-id="${esc(n.id)}">✎</button><button class="btn sm" data-pt="npcGoto" data-id="${esc(n.id)}">📍</button><button class="btn sm d" data-pt="npcDel" data-id="${esc(n.id)}">🗑</button>`, false)).join("");
    const spRows = X.species.map((s) => `<tr class="${s.on ? "" : "off"}">
      <td><span style="font-size:18px">${icon(s)}</span></td><td><b>${esc(s.th)}</b></td>
      <td>${SX.sw(s.on, `data-pt="spOn" data-sp="${esc(s.sp)}"`)}</td>
      ${["price", "growMin", "feedMin", "sell", "dropPrice", "weight"].map((k) => `<td><input class="in pt-num" type="number" min="0" step="${k === "weight" ? "0.1" : "1"}" value="${s[k]}" data-sp="${esc(s.sp)}" data-k="${k}"></td>`).join("")}</tr>`).join("");
    return `${X.bag ? "" : `<div class="pt-warn">⚠️ ไม่พบ Portkey_Bag v1.3.1 · ร้านและไอเทมใช้ไม่ได้จนกว่าจะติดตั้ง</div>`}
      ${center() ? "" : `<div class="sec h"><span class="grow">NPC · ยืนตรงที่จะวาง NPC แล้วกด (NPC หันหน้ามาทางคุณ)</span></div>
      <div class="pt-chips"><span class="pt-chip on" data-pt="npcAdd" data-v="shop">＋ 🏡 ร้านขาย ตรงนี้</span><span class="pt-chip on" data-pt="npcAdd" data-v="buyer">＋ 💰 รับซื้อ ตรงนี้</span></div>
      ${npcRows || `<div class="empty">ยังไม่มี NPC</div>`}`}
      <div class="sec h"><span class="grow">ชนิดที่ขาย · แก้ตัวเลขแล้วกดออกจากช่อง = บันทึก</span><button class="btn sm" data-pt="preset">⚡ ใช้ราคาแนะนำ</button></div>
      <div class="pt-tw"><table class="pt-t"><tr><th></th><th>ชนิด</th><th>ขาย</th><th>ราคา</th><th>โตใน (นาที)</th><th>ให้อาหารภายใน (นาที)</th><th>รับซื้อ</th><th title="ราคารับซื้อของดรอป 1 ชิ้น">ของดรอป</th><th>น้ำหนัก</th></tr>${spRows}</table></div>
      <div class="sec h">อาหาร / น้ำ (${esc(X.currency)})</div>
      ${SX.row('data-pt="price" data-v="foodPrice"', `<span class="ic">🥕</span>`, "ราคาอาหารสัตว์", "ใช้ 1 ชิ้นต่อรอบ (2 รอบต่อตัว)", `<span class="v">${X.foodPrice}</span><span class="ch">›</span>`)}
      ${SX.row('data-pt="price" data-v="waterPrice"', `<span class="ic">💧</span>`, "ราคาน้ำสะอาด", "ใช้ 1 ชิ้นต่อรอบ (2 รอบต่อตัว)", `<span class="v">${X.waterPrice}</span><span class="ch">›</span>`)}
      ${dropRows()}
      ${compRows()}`;
  }
  // v1.9.0 🥚 ไข่สัตว์วิเศษ + สัตว์คู่ใจ
  function compRows() {
    const C = X.comp || {}, o = C.odds || {};
    const r = (v, i, a, b, val) => SX.row(`data-pt="comp" data-v="${v}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${val}</span><span class="ch">›</span>`);
    return `<div class="sec h">🥚 ไข่สัตว์วิเศษ + สัตว์คู่ใจ (ขายไม่ได้ · ผู้เล่นเปิดสมุดด้วย /petbook หรือปุ่ม ${esc(String((X.settings || {}).cardKey || "z").toUpperCase())})</div>
      ${SX.row("", `<span class="ic">🥚</span>`, "ขายไข่ที่ร้าน 🏡", "ปิด = ซื้อไข่ไม่ได้ (ไข่ที่มีอยู่ยังฟักได้)", SX.sw(C.eggOn !== false, 'data-pt="compEgg"'), false)}
      ${r("eggPrice", "💰", "ราคาไข่", "", `${C.eggPrice} ${esc(X.currency)}`)}
      ${r("medPrice", "💊", "ราคายารักษาสัตว์", "ใช้ตอนป่วย · กลับมา 30%", `${C.medPrice} ${esc(X.currency)}`)}
      ${SX.row("", `<span class="ic">🎓</span>`, "สุ่มไข่ตามชั้นปี", "เปิด = ได้เฉพาะสัตว์ที่ชั้นปีของผู้เล่นถึง · ปิด = สุ่มได้ทุกชนิด", SX.sw(C.byYear !== false, 'data-pt="compYear"'))}
      <div class="sec h">🥚 ชนิดที่ฟักได้ · กดตัวเลขเพื่อแก้ (โอกาส = น้ำหนักสุ่ม รวมกันไม่ต้องเท่า 100 · 0 = ไม่ออก)</div>
      ${(C.eggSp || []).map((e) => SX.row("", `<span class="ic">${e.em || "🐾"}</span>`, `${esc(e.th)} <small>${esc(e.sp)}</small>`, esc(e.rareTh || ""),
        `<button class="btn sm" data-pt="comp" data-v="gait:${esc(e.sp)}">${esc(e.gaitTh || "วิ่งเหยาะ")}</button> <button class="btn sm" data-pt="comp" data-v="year:${esc(e.sp)}">ปี ${(C.years || {})[e.sp] || e.year}</button> <button class="btn sm" data-pt="comp" data-v="odds:${esc(e.sp)}">โอกาส ${o[e.sp] || 0}</button>`)).join("")}
      <div class="sec h">🔊 เสียงของเกมตอนฟักไข่ · ใส่ชื่อเสียง (ลองฟังก่อนด้วย /petsound ชื่อ) · เว้นว่าง = ใช้เสียงในสมุด</div>
      ${[["start", "🥚", "ตอนวางไข่"], ["ready", "✨", "ตอนไข่พร้อมฟัก"], ["crack", "💥", "ตอนเปลือกไข่กระเทาะ"], ["born", "🐣", "ตอนลูกสัตว์ออกมา"]].map(([k, i, t]) =>
        r(`snd:${k}`, i, t, "", esc((C.snd || {})[k] || "—"))).join("")}
      ${r("leashM", "📏", "เดินห่างเกินเท่านี้ = เก็บเข้าสมุด", "วาร์ป = เก็บเข้าสมุดด้วย · ไม่หาย พาออกมาใหม่ได้", `${C.leashM ?? 10} เมตร`)}
      ${r("maxComp", "🐾", "เก็บสัตว์คู่ใจได้สูงสุด", "เก็บในสมุด พาออกมาเดินได้ทีละตัว", `${C.maxComp ?? 3} ตัว`)}
      ${r("hatchMin", "⏳", "เวลาฟักไข่", "นับเฉพาะตอนเจ้าของออนไลน์ · 0 = ฟักได้ทันที", `${C.hatchMin ?? 30} นาที`)}
      ${r("gFeed", "🥕", "หลอดอิ่มลดต่อชั่วโมง", "ดูแลเป็นหลอด กดได้ไม่จำกัด", `${C.gFeed ?? 60}%`)}
      ${r("gPlay", "🎾", "หลอดสนุกลดต่อชั่วโมง", "", `${C.gPlay ?? 40}%`)}
      ${r("gBrush", "🪮", "หลอดสะอาดลดต่อชั่วโมง", "", `${C.gBrush ?? 20}%`)}
      ${r("careAdd", "➕", "กดดูแล 1 ครั้ง เพิ่มหลอด", "", `${C.careAdd ?? 20}%`)}
      ${r("bandLo", "⬇️", "ช่วงพอดี ต่ำสุด", "ต่ำกว่านี้ = ความสุขลด", `${C.bandLo ?? 40}%`)}
      ${r("bandHi", "⬆️", "ช่วงพอดี สูงสุด", "เกินนี้ = ความสุขลด และไม่ได้ความผูกพัน", `${C.bandHi ?? 80}%`)}
      ${r("happyUp", "😊", "ความสุขขึ้นต่อชั่วโมง", "เมื่อ 3 หลอดอยู่ในช่วงพอดี", `${C.happyUp ?? 10}%`)}
      ${r("happyDown", "😟", "ความสุขลดต่อชั่วโมง ต่อหลอดที่หลุดช่วง", "พัฟสกีนลดช้ากว่า 25%", `${C.happyDown ?? 5}%`)}
      ${r("dieMin", "💀", "ความสุข 0% นานเท่านี้ = ตาย", "", `${C.dieMin} นาที`)}
      ${r("dropMin", "🎁", "หาของมาให้ทุก", "ตอนพาออกมาเดินด้วย · เก็บค้างได้ 3 ชิ้น", `${C.dropMin} นาที`)}`;
  }
  // v1.7.0 🎁 ของดรอประหว่างเลี้ยง
  function dropRows() {
    const D = X.drop || {};
    return `<div class="sec h">🎁 ของดรอประหว่างเลี้ยง (สุ่ม 1 ครั้งต่อตัว · หล่นข้างสัตว์ มีไฟเรือง · เจ้าของกด F เก็บ)${D.onGround ? ` · บนพื้นตอนนี้ ${D.onGround} ชิ้น` : ""}</div>
      ${SX.row('data-pt="drop" data-v="chance"', `<span class="ic">🎲</span>`, "โอกาสได้ของ", "ต่อสัตว์ 1 ตัว · 0 = ปิด", `<span class="v">${D.chance}%</span><span class="ch">›</span>`)}
      ${SX.row('data-pt="drop" data-v="good"', `<span class="ic">🌟</span>`, "โอกาสเป็นของดี", "ราคา x3 ของธรรมดา", `<span class="v">${D.good}%</span><span class="ch">›</span>`)}
      ${SX.row('data-pt="drop" data-v="rare"', `<span class="ic">💎</span>`, "โอกาสเป็นของหายาก", "ราคา x10 ของธรรมดา", `<span class="v">${D.rare}%</span><span class="ch">›</span>`)}
      ${SX.row('data-pt="drop" data-v="lifeSec"', `<span class="ic">⏳</span>`, "หายไปถ้าไม่เก็บใน", "", `<span class="v">${D.lifeSec} วิ</span><span class="ch">›</span>`)}
      ${SX.row('data-pt="drop" data-v="glow"', `<span class="ic">✨</span>`, "ความสว่างไฟ", "0 = ไม่มีไฟ · สีตามความหายาก", `<span class="v">${D.glow}</span><span class="ch">›</span>`)}
      ${SX.row('data-pt="drop" data-v="zCm"', `<span class="ic">↕</span>`, "ยกของจากพื้น (ซม.)", "ของจมดิน = ใส่ค่าบวก · ลอย = ค่าลบ", `<span class="v">${D.zCm}</span><span class="ch">›</span>`)}`;
  }
  // v1.5.0 📍 เขตเลี้ยงสัตว์
  function zonesTab() {
    const Z = X.zones || [];
    const rows = Z.map((z) => SX.row("", `<span class="ic">📍</span>`, esc(z.name), `รัศมี ${z.r} ม. · เลี้ยงอยู่ ${z.pets} ตัว${z.d != null ? ` · ห่าง ${z.d} ม.` : ""}`,
      `<button class="btn sm" data-pt="zoneEdit" data-id="${esc(z.id)}">✎</button><button class="btn sm" data-pt="zoneGoto" data-id="${esc(z.id)}">📍</button><button class="btn sm d" data-pt="zoneDel" data-id="${esc(z.id)}">🗑</button>`, false)).join("");
    return `<div class="pt-tip">${Z.length ? "มีเขตแล้ว: ผู้เล่นปล่อยสัตว์ได้เฉพาะในเขต · เจ้าของเดินออกนอกเขต สัตว์จะเดินเล่นรอในเขต กลับเข้าเขตแล้วเดินตามต่อ" : "ยังไม่มีเขต: สัตว์เดินตามผู้เล่นได้ทุกที่ (แบบเดิม)"}<br>ผู้เล่นเช็กได้ด้วยแชต <code>/petcheck</code></div>
      <div class="pt-chips"><span class="pt-chip on" data-pt="zoneAdd">＋ 📍 เขตใหม่ ตรงที่ฉันยืน (รัศมี 20 ม.)</span></div>
      ${rows || `<div class="empty">ยังไม่มีเขต</div>`}`;
  }
  function zoneEdit(z) {
    SX.openSheet(`<h4>📍 แก้เขตเลี้ยงสัตว์</h4>
      <div class="op" data-pick="name"><div>ชื่อเขต<small style="display:block;color:var(--t8d8d94, #8d8d94)">${esc(z.name)}</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="r"><div>รัศมี<small style="display:block;color:var(--t8d8d94, #8d8d94)">${z.r} ม.</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="here"><div>📍 ย้ายกลางเขตมาตรงที่ฉันยืน</div></div>
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อเขต", "ขึ้นบนป้ายลอยกลางเขต (ไม่เกิน 30 ตัว)", z.name, (t) => { if (!t.trim()) return false; act("zoneSet", { id: z.id, name: t.trim() }); }, { value: z.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "r") { askNum("รัศมีเขต", z.r, "ม.", 3, 300, (n) => act("zoneSet", { id: z.id, r: n })); return false; }
      if (v === "here") { act("zoneSet", { id: z.id, here: true }); return; }
      return false;
    });
  }
  function wildTab() {
    const sp = X.species.find((s) => s.sp === wildSp);
    const rows = X.wild.map((w) => SX.row("", `<span class="ic">${icon(w)}</span>`, esc(w.th), `โดย ${esc(w.by)}${w.d != null ? ` · ${w.d} ม.` : ""}`,
      `<button class="btn sm" data-pt="wildGoto" data-id="${esc(w.id)}">📍</button><button class="btn sm d" data-pt="wildDel" data-id="${esc(w.id)}">🗑</button>`, false)).join("");
    return `<div class="pt-tip">คำสั่งแชต: <code>/pet spawn niffler 3</code> · <code>/pet spawn puff baby</code> · <code>/pet clear</code> (ใกล้ตัว 50 ม.) · <code>/pet clearall</code> · <code>/pet list</code><br>สัตว์ป่าไม่มีเจ้าของ จับไม่ได้ หายเมื่อรีสตาร์ทเซิร์ฟ · สูงสุด ${X.settings.maxWild} ตัวทั้งเซิร์ฟ</div>
      <div class="pt-grid">${X.species.map((s) => `<div class="pt-sp${wildSp === s.sp ? " on" : ""}" data-pt="wsp" data-v="${esc(s.sp)}"><span>${icon(s)}</span><b>${esc(s.th)}</b></div>`).join("")}</div>
      ${sp ? `<div class="pt-name"><span class="pt-chip${wildBaby ? "" : " on"}" data-pt="wbaby" data-v="0">ตัวโต</span>${sp.baby !== sp.sp ? `<span class="pt-chip${wildBaby ? " on" : ""}" data-pt="wbaby" data-v="1">ตัวลูก</span>` : ""}
        <span class="grow"></span><button class="btn sm" data-pt="wn" data-v="-1">−</button><b style="min-width:22px;text-align:center">${wildN}</b><button class="btn sm" data-pt="wn" data-v="1">＋</button>
        <button class="btn p" data-pt="wildSpawn">🌿 เสกตรงหน้า</button></div>` : `<div class="empty">เลือกชนิดที่จะเสก</div>`}
      <div class="sec h"><span class="grow">สัตว์ป่าที่เสกไว้ (${X.wild.length})</span>${X.wild.length ? `<button class="btn sm d" data-pt="wildClear">ลบทั้งหมด</button>` : ""}</div>
      ${rows || `<div class="empty">ยังไม่มี</div>`}`;
  }
  function settingsTab() {
    const s = X.settings;
    const r = (k, i, a, b, v) => SX.row(`data-pt="set" data-v="${k}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${v}</span><span class="ch">›</span>`);
    return `${r("cardKey", "⌨️", "ปุ่มจัดการสัตว์ (ผู้เล่น)", "ตามฉัน · นั่งรอ · เก็บตัวโต (การ์ดลอยบนหัวสัตว์)", esc(String(s.cardKey).toUpperCase()))}
      ${r("npcRangeM", "📡", "ระยะขึ้นป้าย \"F\" ที่ NPC", "", `${s.npcRangeM} ม.`)}
      <div class="sec h">🪧 ป้ายบนหัว NPC ฟาร์ม (ภาษาไทย)</div>
      ${SX.row("", `<span class="ic">🪧</span>`, "แสดงป้ายบนหัว NPC", "ร้านขาย 🏡 และรับซื้อ 💰 · ขึ้นตลอด ซ่อนตอนเปิดหน้าต่าง", SX.sw(s.labelOn !== false, 'data-pt="labelOn"'), false)}
      ${X.look && X.look.props ? SX.row("", `<span class="ic">🔭</span>`, "ระยะมองเห็นป้าย / การ์ดบนหัวสัตว์", "ตั้งที่ ADMIN › 🪑 พร็อพ › ⚙️ ตั้งค่า › 👁 ระยะมองเห็นป้าย", `<span class="v">ป้าย ${X.look.npcM} ม. · การ์ด ${X.look.petM} ม.</span>`, false) : r("labelRangeM", "🔭", "ระยะที่ยังเห็นป้าย", "ไกลกว่านี้ป้ายจางหาย (ลง Portkey_Props v1.6.4+ เพื่อตั้งรวมที่หน้าพร็อพ)", `${s.labelRangeM} ม.`)}
      ${r("labelHeightCm", "↕️", "ความสูงป้าย", "0 = เหนือหัวพอดี · บวก = สูงขึ้น", `${s.labelHeightCm > 0 ? "+" : ""}${s.labelHeightCm} ซม.`)}
      <div class="sec h">🐾 การ์ดสถานะบนหัวสัตว์ (ผู้เล่น)</div>
      ${r("petCardHeightCm", "↕️", "ความสูงการ์ดบนหัวสัตว์", "0 = ค่าตามชนิดสัตว์ · บวก = สูงขึ้น", `${s.petCardHeightCm > 0 ? "+" : ""}${s.petCardHeightCm || 0} ซม.`)}
      <div class="sec h">อื่น ๆ</div>
      ${r("maxDistM", "📏", "ระยะห่างสูงสุดของสัตว์", "เจ้าของเดินห่างเกินนี้ = ลูกสัตว์ตาย (ตัวโตแค่ถูกเก็บ) · เตือนที่ 75% · 0 = ปิด", s.maxDistM > 0 ? `${s.maxDistM} ม.` : "ปิด")}
      ${r("maxWild", "🌿", "สัตว์ป่าสูงสุดทั้งเซิร์ฟ", "กันเซิร์ฟหน่วง", `${s.maxWild} ตัว`)}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "สัตว์เลี้ยง"</div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    takeOpen();
    const warn = X.api ? "" : `<div class="pt-warn">⚠️ เซิร์ฟไม่มีระบบสัตว์ (Beast) ของ ArcaneMP: เรียกสัตว์ออกมาไม่ได้</div>`;
    return `<div class="pt">${warn}${tabs()}${tab === "farm" ? farmTab() : tab === "zones" ? zonesTab() : tab === "wild" ? wildTab() : tab === "settings" ? settingsTab() : raiseTab()}</div>`;
  }
  function askNum(title, cur, unit, lo, hi, fn) { SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" }); }
  function npcEdit(n) {
    const looks = X.looks.map(([id, l]) => `<div class="op" data-pick="look:${esc(id)}"><div>${esc(l)}</div>${id === n.look ? '<span class="ck">✓</span>' : ""}</div>`).join("");
    const buys = n.kind === "buyer" ? `<h4 style="margin-top:12px">รับซื้อชนิด (ไม่เลือก = ทุกชนิด)</h4><div class="pt-grid">${X.species.map((s) => `<div class="pt-sp${n.buys && n.buys.includes(s.sp) ? " on" : ""}" data-pick="buy:${esc(s.sp)}"><span>${icon(s)}</span><b>${esc(s.th)}</b></div>`).join("")}</div>` : "";
    SX.openSheet(`<h4>${n.kind === "buyer" ? "💰" : "🏡"} แก้ NPC</h4>
      <div class="op" data-pick="name"><div>ชื่อป้าย<small style="display:block;color:var(--t8d8d94, #8d8d94)">${esc(n.name)}</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="here"><div>📍 ย้ายมาตรงที่ฉันยืน</div></div>
      <h4 style="margin-top:12px">หน้าตา NPC</h4><div style="max-height:180px;overflow-y:auto">${looks}</div>${buys}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อร้าน / ชื่อป้าย NPC", "ขึ้นบนป้ายเหนือหัว NPC (ภาษาไทยได้ · ไม่เกิน 30 ตัว)", n.name, (t) => { if (!t.trim()) return false; act("npcSet", { id: n.id, name: t.trim() }); }, { value: n.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "here") { act("npcSet", { id: n.id, here: true }); return; }
      if (v.startsWith("look:")) { n.look = v.slice(5); act("npcSet", { id: n.id, look: n.look }); npcEdit(n); return false; }
      if (v.startsWith("buy:")) { const sp = v.slice(4); n.buys = n.buys || []; n.buys = n.buys.includes(sp) ? n.buys.filter((x) => x !== sp) : n.buys.concat(sp); act("npcSet", { id: n.id, buys: n.buys }); npcEdit(n); return false; }
      return false;
    });
  }
  function click(e) {
    const el = e.target.closest("[data-pt]"); if (!el || el.disabled) return !!e.target.closest(".pt");
    const d = el.dataset, a = d.pt;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "reload") { SX.get(ID); return true; }
    if (a === "compKill") { SX.askText("ลบสัตว์คู่ใจ", "ลบถาวร ผู้เล่นจะไม่ได้อะไรคืน?", null, () => act("compKill", { sid: d.sid }), { ok: "ลบ", danger: true }); return true; }
    if (a === "compYear") { act("compCfg", { byYear: !(X.comp && X.comp.byYear !== false) }); return true; }
    if (a === "compEgg") { act("compCfg", { eggOn: !(X.comp && X.comp.eggOn !== false) }); return true; }
    if (a === "comp") {
      const C = X.comp || {};
      if (d.v.startsWith("year:")) { const sp = d.v.slice(5), e = (C.eggSp || []).find((x) => x.sp === sp) || {}; askNum("ฟักได้ตั้งแต่ชั้นปี", (C.years || {})[sp] || e.year || 1, "", 1, 7, (n) => act("compCfg", { years: { [sp]: n } })); return true; }
      if (d.v.startsWith("snd:")) { const k = d.v.slice(4); SX.askText("ชื่อเสียงของเกม", "เช่น ui_loot_pickup · ลองก่อนด้วย /petsound ชื่อ · เว้นว่าง = ใช้เสียงในสมุด", "ui_loot_pickup", (v) => { act("compCfg", { snd: { [k]: String(v || "").trim() } }); }, { value: (C.snd || {})[k] || "", ok: "บันทึก", max: 80 }); return true; }
      if (d.v.startsWith("gait:")) { const sp = d.v.slice(5), G = ["walk", "jog", "sprint"], e = (C.eggSp || []).find((x) => x.sp === sp) || {}; act("compCfg", { gait: { [sp]: G[(G.indexOf(e.gait || "jog") + 1) % 3] } }); return true; }  // v1.13.0 กดวน เดิน → วิ่งเหยาะ → วิ่งเร็ว
      if (d.v.startsWith("odds:")) { const sp = d.v.slice(5); askNum("โอกาส (น้ำหนักสุ่ม)", (C.odds || {})[sp] || 0, "", 0, 100, (n) => act("compCfg", { odds: { [sp]: n } })); return true; }
      const L = { eggPrice: ["ราคาไข่", "", 0, 1e7], medPrice: ["ราคายา", "", 0, 1e7], maxComp: ["เก็บสัตว์คู่ใจได้สูงสุด", "ตัว", 1, 10], leashM: ["เดินห่างเกินเท่านี้ = เก็บเข้าสมุด", "เมตร", 3, 500], hatchMin: ["เวลาฟักไข่", "นาที", 0, 1440], gFeed: ["หลอดอิ่มลดต่อชั่วโมง", "%", 0, 600], gPlay: ["หลอดสนุกลดต่อชั่วโมง", "%", 0, 600], gBrush: ["หลอดสะอาดลดต่อชั่วโมง", "%", 0, 600], careAdd: ["กดดูแล 1 ครั้ง เพิ่มหลอด", "%", 1, 100], bandLo: ["ช่วงพอดี ต่ำสุด", "%", 0, 99], bandHi: ["ช่วงพอดี สูงสุด", "%", 1, 100], happyUp: ["ความสุขขึ้นต่อชั่วโมง", "%", 0, 100], happyDown: ["ความสุขลดต่อชั่วโมง ต่อหลอดที่หลุดช่วง", "%", 0, 100], dieMin: ["ความสุข 0% นานเท่านี้ = ตาย", "นาที", 1, 1440], dropMin: ["หาของมาให้ทุก", "นาที", 1, 1440] }[d.v];
      if (L) askNum(L[0], C[d.v], L[1], L[2], L[3], (n) => act("compCfg", { [d.v]: n }));
      return true;
    }
    if (a === "kill") { SX.askText("ลบสัตว์ที่กำลังเลี้ยง", "ลบถาวร ผู้เล่นจะไม่ได้ของคืน?", null, () => act("kill", { sid: d.sid }), { ok: "ลบ", danger: true }); return true; }
    if (a === "npcAdd") { act("npcAdd", { kind: d.v }); return true; }
    if (a === "npcEdit") { const n = X.npcs.find((x) => x.id === d.id); if (n) npcEdit({ ...n, buys: [...(n.buys || [])] }); return true; }
    if (a === "npcGoto") { act("npcGoto", { id: d.id }); return true; }
    if (a === "npcDel") { SX.askText("ลบ NPC", "ลบ NPC นี้?", null, () => act("npcDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "zoneAdd") { act("zoneAdd", {}); return true; }
    if (a === "zoneEdit") { const z = (X.zones || []).find((x) => x.id === d.id); if (z) zoneEdit({ ...z }); return true; }
    if (a === "zoneGoto") { act("zoneGoto", { id: d.id }); return true; }
    if (a === "zoneDel") { SX.askText("ลบเขต", "ลบเขตนี้? สัตว์ที่เลี้ยงในเขตนี้จะย้ายไปเขตที่ใกล้ที่สุด", null, () => act("zoneDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "preset") { SX.askText("ใช้ราคาแนะนำ", "ทุกตัวโต 10 นาที · ลูก/รับซื้อ: ธรรมดา 40/85 · กลาง 80/145 · หายาก 200/285 · ตำนาน 500/615 · ของดรอป 10/20/35/60 · อาหาร 5 น้ำ 3 (ไม่เปลี่ยนการเปิด/ปิดขาย)", null, () => act("preset", {}), { ok: "ใช้ราคานี้" }); return true; }
    if (a === "drop") {
      const D = X.drop || {};
      if (d.v === "chance") askNum("โอกาสได้ของ", D.chance, "%", 0, 100, (n) => act("dropCfg", { chance: n }));
      if (d.v === "good") askNum("โอกาสเป็นของดี", D.good, "%", 0, 100, (n) => act("dropCfg", { good: n }));
      if (d.v === "rare") askNum("โอกาสเป็นของหายาก", D.rare, "%", 0, 100, (n) => act("dropCfg", { rare: n }));
      if (d.v === "lifeSec") askNum("หายไปถ้าไม่เก็บใน", D.lifeSec, "วิ", 10, 3600, (n) => act("dropCfg", { lifeSec: n }));
      if (d.v === "glow") askNum("ความสว่างไฟ", D.glow, "", 0, 1000, (n) => act("dropCfg", { glow: n }));
      if (d.v === "zCm") askNum("ยกของจากพื้น", D.zCm, "ซม.", -300, 300, (n) => act("dropCfg", { zCm: n }));
      return true;
    }
    if (a === "spOn") { act("species", { sp: d.sp, on: !el.classList.contains("on") }); return true; }
    if (a === "price") { askNum(d.v === "foodPrice" ? "ราคาอาหารสัตว์" : "ราคาน้ำสะอาด", X[d.v], X.currency, 0, 1000000, (n) => act("prices", { [d.v]: n })); return true; }
    if (a === "wsp") { wildSp = d.v; wildBaby = false; SX.renderAll(); return true; }
    if (a === "wbaby") { wildBaby = d.v === "1"; SX.renderAll(); return true; }
    if (a === "wn") { wildN = Math.max(1, Math.min(10, wildN + Number(d.v))); SX.renderAll(); return true; }
    if (a === "wildSpawn") { act("wildSpawn", { sp: wildSp, baby: wildBaby, count: wildN }); return true; }
    if (a === "wildGoto") { act("wildGoto", { id: d.id }); return true; }
    if (a === "wildDel") { act("wildDel", { id: d.id }); return true; }
    if (a === "wildClear") { SX.askText("ลบสัตว์ป่าทั้งหมด", "ลบสัตว์ป่าที่เสกไว้ทั้งเซิร์ฟ?", null, () => act("wildClear", {}), { ok: "ลบทั้งหมด", danger: true }); return true; }
    if (a === "labelOn") { act("settings", { labelOn: !(X.settings.labelOn !== false) }); return true; }
    if (a === "set") {
      const s = X.settings;
      if (d.v === "maxDistM") askNum("ระยะห่างสูงสุดของสัตว์ (0 = ปิด)", s.maxDistM ?? 40, "ม.", 0, 500, (n) => act("settings", { maxDistM: n }));
      if (d.v === "maxWild") askNum("สัตว์ป่าสูงสุดทั้งเซิร์ฟ", s.maxWild, "ตัว", 0, 500, (n) => act("settings", { maxWild: n }));
      if (d.v === "petCardHeightCm") askNum("ความสูงการ์ดบนหัวสัตว์ (ซม.)", s.petCardHeightCm || 0, "ซม.", -100, 300, (n) => act("settings", { petCardHeightCm: n }));
      if (d.v === "labelRangeM") askNum("ระยะที่ยังเห็นป้าย", s.labelRangeM, "ม.", 1, 200, (n) => act("settings", { labelRangeM: n }));
      if (d.v === "labelHeightCm") askNum("ความสูงป้าย (ซม.)", s.labelHeightCm, "ซม.", -100, 300, (n) => act("settings", { labelHeightCm: n }));
      if (d.v === "npcRangeM") askNum("ระยะขึ้นป้าย F", s.npcRangeM, "ม.", 1, 20, (n) => act("settings", { npcRangeM: n }));
      if (d.v === "cardKey") SX.askText("ปุ่มจัดการสัตว์", "a-z, 0-9, f1-f12, insert, end, pageup, pagedown (ห้ามซ้ำ F, F5, Home)", String(s.cardKey), (v) => { v = String(v).trim().toLowerCase(); if (!/^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|insert|end|pageup|pagedown)$/.test(v) || ["f", "f5", "e"].includes(v)) { SX.toast("ใช้ปุ่มนี้ไม่ได้", false); return false; } act("settings", { cardKey: v }); }, { value: String(s.cardKey), ok: "บันทึก" });
      return true;
    }
    return true;
  }
  function change(e) {
    const t = e.target; if (!t.classList || !t.classList.contains("pt-num")) return false;
    const v = Number(t.value); if (!Number.isFinite(v) || v < 0) { SX.toast("ตัวเลขไม่ถูกต้อง", false); return true; }
    act("species", { sp: t.dataset.sp, [t.dataset.k]: v });
    return true;
  }
  function input(e) { return !!(e.target.classList && e.target.classList.contains("pt-num")); }
  SX.registerPage(ID, { render, click, change, input, data(d) {
    const typing = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("pt-num");
    X = d; return !typing;
  } });
})();
