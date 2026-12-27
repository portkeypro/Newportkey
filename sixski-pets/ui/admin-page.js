// =====================================================================
// sixski-pets v1.14.0: หน้า 🐾 สัตว์เลี้ยง ในเมนู ADMIN (sixski-admin v1.9.0+)
// แท็บ: 🐾 สัตว์ของผู้เล่น · 🥚 ไข่ (+ NPC ถ้าไม่มีหน้าร้านค้า) · 🥕 การดูแล · 🎁 ของที่หาได้ · 🌿 สัตว์ป่า · ⚙️ ตั้งค่า
// =====================================================================
(() => {
  const ID = "pets";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const icon = (s) => (s && s.img ? `<img class="pi" src="${esc(s.img)}" alt="">` : esc(s && s.em)); // v1.4.0 รูปสัตว์ (ไม่มีรูป = อีโมจิ)
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "pets", wildSp = "", wildBaby = false, wildN = 1;
  const P = (k) => !!(X && X.perms && X.perms[k]);
  // v1.11.0 วาง ย้าย ลบ NPC ร้าน อยู่ที่หน้า 🏪 ร้านค้า (Portkey_Shop 1.7.0+) · หน้านี้เหลือไข่ การดูแล และราคา
  const center = () => !!(SX.shopCenter && SX.sees && SX.sees("shop"));
  function takeOpen() {
    const w = SX.openShop, n = w && w.ext === ID ? X.npcs.find((x) => x.id === w.id) : null;
    if (!n) return;
    SX.openShop = null; tab = "egg";
    setTimeout(() => npcEdit({ ...n, buys: [...(n.buys || [])] }), 0);
  }
  function tabs() {
    const T = [["pets", `🐾 สัตว์ของผู้เล่น (${X.comp.list.reduce((t, p) => t + p.pets.length, 0)})`, P("petsManage")], ["egg", "🥚 ไข่", P("petsFarm")], ["care", "🥕 การดูแล", P("petsFarm")], ["loot", "🎁 ของที่หาได้", P("petsFarm")], ["attack", "⚔️ โจมตี", P("petsFarm")], ["wild", `🌿 สัตว์ป่า (${X.wild.length})`, P("petsWild")], ["settings", "⚙️ ตั้งค่า", P("petsSettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "pets";
    return `${SX.links ? SX.links([["shop", "🏪 ไปหน้าร้านค้า"]]) : ""}<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pt="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  const STARS = (n) => "★".repeat(n) + "☆".repeat(3 - n);
  function petsTab() {
    const L = X.comp.list;
    return `<div class="sec"><span class="grow">ผู้เล่นออนไลน์ ${L.length} คน · สัตว์ทั้งเซิร์ฟ (รวมออฟไลน์) ${X.comp.total} ตัว</span><button class="btn sm" data-pt="reload">↻</button></div>
      ${L.map((p) => `<div class="sec h">[${esc(p.sid)}] ${esc(p.player)} · ${p.pets.length} ตัว · วันนี้หาของได้ ${p.today} ชิ้น${p.old ? ` · สัตว์แบบเก่ารอปล่อย ${p.old} ตัว` : ""}${SX.sub ? SX.sub(p.sub) : ""}</div>`
        + p.pets.map((c) => SX.row("", `<span class="ic">${icon(c)}</span>`, `${esc(c.name)} <span class="mu" style="font-weight:500">ลูก${esc(c.th)} ${STARS(c.star)}</span>`,
          `${c.guard ? "🛡️ " : ""}🥕 ${c.feed}% · ${esc(c.mood)} ${c.happy}% · 💞 Lv ${c.lv} · ${c.out ? "พาออกมาเดิน" : "อยู่ในสมุด"}`, `<button class="btn sm d" data-pt="compKill" data-sid="${esc(p.sid)}" data-id="${esc(c.id)}" data-nm="${esc(c.name)}">ลบ</button>`, false)).join("")).join("")
        || `<div class="empty">ยังไม่มีผู้เล่นออนไลน์ที่มีสัตว์<br><span class="mu">ผู้เล่นซื้อไข่ที่ NPC 🏡 แล้วฟักในสมุด /petbook</span></div>`}`;
  }
  // แถวตั้งค่า 1 ค่า (กดแล้วใส่ตัวเลข)
  const r = (v, i, a, b, val) => SX.row(`data-pt="comp" data-v="${v}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${val}</span><span class="ch">›</span>`);
  // v1.16.0 NPC ตัวเดียวซื้อและขายได้
  const KIND = { both: ["🐾", "ซื้อและขาย"], shop: ["🏡", "ขายอย่างเดียว"], buyer: ["💰", "รับซื้ออย่างเดียว"] };
  const kindOf = (n) => KIND[n.kind] || KIND.shop;
  function npcRows() {
    if (center()) return "";
    const rows = X.npcs.map((n) => SX.row("", `<span class="ic">${kindOf(n)[0]}</span>`, esc(n.name),
      `${kindOf(n)[1]}${n.kind !== "shop" ? ` · รับซื้อของจาก: ${n.buys && n.buys.length ? n.buys.length + " ชนิด" : "ทุกชนิด"}` : ""} · ${esc(n.lookName)}${n.d != null ? ` · ${n.d} ม.` : ""}`,
      `<button class="btn sm" data-pt="npcEdit" data-id="${esc(n.id)}">✎</button><button class="btn sm" data-pt="npcGoto" data-id="${esc(n.id)}">ไปที่ร้าน</button><button class="btn sm d" data-pt="npcDel" data-id="${esc(n.id)}">🗑</button>`, false)).join("");
    return `<div class="sec h"><span class="grow">NPC · ยืนตรงที่จะวาง NPC แล้วกด (NPC หันหน้ามาทางคุณ)</span></div>
      <div class="pt-chips">${Object.entries(KIND).map(([k, [ic, l]]) => `<span class="pt-chip on" data-pt="npcAdd" data-v="${k}">＋ ${ic} ${l}</span>`).join("")}</div>
      ${rows || `<div class="empty">ยังไม่มี NPC</div>`}`;
  }
  const bagWarn = () => (X.bag ? "" : `<div class="pt-warn">⚠️ ไม่พบ Portkey_Bag v1.3.1 · ร้านและไอเทมใช้ไม่ได้จนกว่าจะติดตั้ง</div>`);
  function eggTab() {
    const C = X.comp || {}, o = C.odds || {}, so = C.starOdds || [], sum = so.reduce((t, x) => t + x, 0) || 1;
    return `${bagWarn()}${npcRows()}
      <div class="sec h">🥚 ไข่สัตว์วิเศษ (ผู้เล่นเปิดสมุดด้วย /petbook หรือปุ่ม ${esc(String((X.settings || {}).cardKey || "z").toUpperCase())})</div>
      ${SX.row("", `<span class="ic">🥚</span>`, "ขายไข่ที่ร้าน 🏡", "ปิด = ซื้อไข่ไม่ได้ (ไข่ที่มีอยู่ยังฟักได้)", SX.sw(C.eggOn !== false, 'data-pt="compEgg"'), false)}
      ${r("eggPrice", "💰", "ราคาไข่", "", `${C.eggPrice} ${esc(X.currency)}`)}
      ${r("hatchMin", "⏳", "เวลาฟักไข่", "นับเฉพาะตอนเจ้าของออนไลน์ · 0 = ฟักได้ทันที", `${C.hatchMin} นาที`)}
      ${SX.row("", `<span class="ic">🎓</span>`, "สุ่มไข่ตามชั้นปี", "เปิด = ได้เฉพาะสัตว์ที่ชั้นปีของผู้เล่นถึง · ปิด = สุ่มได้ทุกชนิด", SX.sw(C.byYear !== false, 'data-pt="compYear"'))}
      <div class="sec h">⭐ โอกาสได้ดาวตอนฟัก (น้ำหนักสุ่ม รวมกันไม่ต้องเท่า 100)</div>
      ${["★ ธรรมดา", "★★ ดี", "★★★ พิเศษ"].map((t, i) => r(`starOdds:${i}`, "⭐", t, `ตอนนี้ = ${Math.round((so[i] / sum) * 1000) / 10}%`, so[i])).join("")}
      <div class="sec h">🥚 ชนิดที่ฟักได้ · กดตัวเลขเพื่อแก้ (โอกาส = น้ำหนักสุ่ม รวมกันไม่ต้องเท่า 100 · 0 = ไม่ออก)</div>
      ${(C.eggSp || []).map((e) => SX.row("", `<span class="ic">${e.em || "🐾"}</span>`, `${esc(e.th)} <small>${esc(e.sp)}</small>`, esc(e.rareTh || ""),
        `<button class="btn sm" data-pt="comp" data-v="gait:${esc(e.sp)}">${esc(e.gaitTh || "วิ่งเหยาะ")}</button> <button class="btn sm" data-pt="comp" data-v="year:${esc(e.sp)}">ปี ${(C.years || {})[e.sp] || e.year}</button> <button class="btn sm" data-pt="comp" data-v="odds:${esc(e.sp)}">โอกาส ${o[e.sp] || 0}</button>`)).join("")}
      <div class="sec h">🔊 เสียงของเกมตอนฟักไข่ · ใส่ชื่อเสียง (ลองฟังก่อนด้วย /petsound ชื่อ) · เว้นว่าง = ใช้เสียงในสมุด</div>
      ${[["start", "🥚", "ตอนวางไข่"], ["ready", "✨", "ตอนไข่พร้อมฟัก"], ["crack", "💥", "ตอนเปลือกไข่กระเทาะ"], ["born", "🐣", "ตอนลูกสัตว์ออกมา"]].map(([k, i, t]) =>
        r(`snd:${k}`, i, t, "", esc((C.snd || {})[k] || "—"))).join("")}`;
  }
  const dieIn = (hi, rate) => (rate > 0 ? `จาก ${hi}% ตายใน ${Math.round((hi / rate) * 10) / 10} ชม.` : "ปิดความหิว");
  function careTab() {
    const C = X.comp || {};
    return `${bagWarn()}<div class="sec h">🥕 ความหิว · หมด = ตายถาวร (นับเวลาจริง แม้ออกเกมหรือปิดเซิร์ฟ)</div>
      ${r("bookFeed", "📖", "อยู่ในสมุด / ออฟไลน์ หิวต่อชั่วโมง", `${dieIn(C.bandHi, C.bookFeed)} · 0 = ไม่หิว`, `${C.bookFeed}%`)}
      ${r("gFeed", "🐾", "พาออกมาเดิน หิวต่อชั่วโมง", dieIn(C.bandHi, C.gFeed), `${C.gFeed}%`)}
      ${SX.row('data-pt="price" data-v="foodPrice"', `<span class="ic">🥕</span>`, "ราคาอาหารสัตว์", "", `<span class="v">${X.foodPrice} ${esc(X.currency)}</span><span class="ch">›</span>`)}
      <div class="sec h">🍯 น้ำผึ้งฟีนิกซ์ (กินแล้วไม่หิวไม่ตาย)</div>
      ${r("honeyPrice", "💰", "ราคาน้ำผึ้ง", "", `${C.honeyPrice} ${esc(X.currency)}`)}
      ${r("honeyTrade", "💎", "แลกด้วยของหายาก", "ชนิดไหนก็ได้ · 0 = ปิดแลก", C.honeyTrade > 0 ? `${C.honeyTrade} ชิ้น` : "ปิด")}
      ${r("honeyDays", "🛡️", "กันตายนาน", "", `${C.honeyDays} วัน`)}
      ${r("honeyCool", "⏳", "ตัวเดิมกินซ้ำได้ทุก", "นับจากครั้งที่กิน", `${C.honeyCool} วัน`)}
      <div class="sec h">💞 การดูแล (ตอนพาออกมา)</div>
      ${r("gPlay", "🎾", "หลอดสนุกลดต่อชั่วโมง", "", `${C.gPlay}%`)}
      ${r("gBrush", "🪮", "หลอดสะอาดลดต่อชั่วโมง", "", `${C.gBrush}%`)}
      ${r("careAdd", "➕", "กดดูแล 1 ครั้ง เพิ่มหลอด", "รวมอาหาร 1 ชิ้น", `${C.careAdd}%`)}
      ${r("bandLo", "⬇️", "ช่วงพอดี ต่ำสุด", "ต่ำกว่านี้ = ความสุขลด", `${C.bandLo}%`)}
      ${r("bandHi", "⬆️", "ช่วงพอดี สูงสุด", "เกินนี้ = ความสุขลด และไม่ได้ความผูกพัน", `${C.bandHi}%`)}
      ${r("happyUp", "😊", "ความสุขขึ้นต่อชั่วโมง", "เมื่อ 3 หลอดอยู่ในช่วงพอดี", `${C.happyUp}%`)}
      ${r("happyDown", "😟", "ความสุขลดต่อชั่วโมง ต่อหลอดที่หลุดช่วง", "พัฟสกีนลดช้ากว่า 25%", `${C.happyDown}%`)}
      ${r("dieMin", "💀", "ความสุข 0% นานเท่านี้ = ตาย", "", `${C.dieMin} นาที`)}
      ${r("medPrice", "💊", "ราคายารักษาสัตว์", "ใช้ตอนป่วย · กลับมา 30%", `${C.medPrice} ${esc(X.currency)}`)}
      ${r("leashM", "📏", "เดินห่างเกินเท่านี้ = เก็บเข้าสมุด", "วาร์ป = เก็บเข้าสมุดด้วย · ไม่หาย พาออกมาใหม่ได้", `${C.leashM} เมตร`)}
      ${r("maxComp", "🐾", "เก็บสัตว์ได้สูงสุดต่อคน", "กันเซิร์ฟหน่วง · พาออกมาเดินได้ทีละตัว", `${C.maxComp} ตัว`)}`;
  }
  function lootTab() {
    const C = X.comp || {}, D = X.drop || {}, g = C.starGood || [], k = C.starRare || [];
    const d = (v, i, a, b) => SX.row(`data-pt="drop" data-v="${v}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${D[v]}%</span><span class="ch">›</span>`);
    return `<div class="sec h">🎁 ของที่สัตว์หาได้ (เฉพาะตัวที่พาออกมา)</div>
      ${r("dropMin", "⏱️", "หาของมาให้ทุก", "เก็บค้างได้ 3 ชิ้น", `${C.dropMin} นาที`)}
      ${r("dayCap", "📅", "หาได้สูงสุดต่อวัน ต่อตัวละคร", "นับรวมทุกตัว · เริ่มใหม่เที่ยงคืน · 0 = ไม่จำกัด", C.dayCap > 0 ? `${C.dayCap} ชิ้น` : "ไม่จำกัด")}
      ${d("good", "🌟", "โอกาสเป็นของดี", "ราคา x3 ของธรรมดา · Lv ละ +3%")}
      ${d("rare", "💎", "โอกาสเป็นของหายาก", "ราคา x10 ของธรรมดา · Lv ละ +1%")}
      <div class="sec h">⭐ โบนัสตามดาว (บวกเพิ่มจากโอกาสข้างบน)</div>
      ${["★", "★★", "★★★"].map((t, i) => r(`starGood:${i}`, "🌟", `${t} ของดีเพิ่ม`, "", `+${g[i]}%`) + r(`starRare:${i}`, "💎", `${t} ของหายากเพิ่ม`, "", `+${k[i]}%`)).join("")}
      <div class="sec h"><span class="grow">💰 ราคารับซื้อ (${esc(X.currency)}) · แก้ตัวเลขแล้วกดออกจากช่อง = บันทึก</span><button class="btn sm" data-pt="preset">⚡ ใช้ราคาแนะนำ</button></div>
      <div class="pt-tw"><table class="pt-t"><tr><th></th><th>ชนิด</th><th>ของธรรมดา</th><th>ราคา</th><th>ของดี</th><th>ของหายาก</th></tr>${X.species.filter((s) => s.dropName).map((s) => `<tr><td><span style="font-size:18px">${icon(s)}</span></td><td><b>${esc(s.th)}</b></td><td>${esc(s.dropName)}</td>
      <td><input class="in pt-num" type="number" min="0" step="1" value="${s.dropPrice}" data-sp="${esc(s.sp)}" data-k="dropPrice"></td><td>${s.dropGood}</td><td>${s.dropRare}</td></tr>`).join("")}</table></div>`;
  }
  // v1.19.0 ⚔️ สั่งสัตว์โจมตีผู้เล่น
  function attackTab() {
    const C = X.comp || {}, on = C.atkOn !== false;
    return `${SX.row('data-pt="atkOn"', `<span class="ic">⚔️</span>`, "ให้สั่งสัตว์โจมตีผู้เล่นได้", `ปุ่ม ${X.settings.atkKey ? esc(String(X.settings.atkKey).toUpperCase()) : "(ไม่ได้ตั้ง)"} หรือพิมพ์ /petattack · ตีจนตายไม่ได้ เหลือเลือด 1 เสมอ`, `<span class="v">${on ? "เปิด" : "ปิด"}</span><span class="ch">›</span>`)}
      <div class="sec h">💥 ความแรง (% ของเลือดเต็มของเป้าหมาย)</div>
      ${r("atkPct", "💥", "แรงเริ่มต้น", "Lv 1 ดาวเดียว", `${C.atkPct}%`)}
      ${r("atkLv", "💞", "เพิ่มต่อ Lv", "Lv 2 ขึ้นไป", `+${C.atkLv}%`)}
      ${r("atkStar", "⭐", "เพิ่มต่อดาว", "★★ ขึ้นไป", `+${C.atkStar}%`)}
      ${r("atkMax", "⛔", "แรงสุดไม่เกิน", "", `${C.atkMax}%`)}
      <div class="sec h">⏳ การใช้งาน</div>
      ${r("atkCool", "⏳", "พักก่อนสั่งใหม่", "นับต่อตัวละคร", `${C.atkCool} วินาที`)}
      ${r("atkRangeM", "🎯", "ระยะที่สั่งได้", "", `${C.atkRangeM} เมตร`)}
      ${r("atkFeed", "🥕", "ความอิ่มที่เสียต่อครั้ง", "ต่ำกว่า 20% = สั่งไม่ได้", `${C.atkFeed}%`)}
      <div class="sec h">🐾 ชนิดที่โจมตีได้ (ไม่เลือก = แค่ขู่ ไม่เสียเลือด)</div>
      <div class="pt-grid">${(C.eggSp || []).map((e) => `<div class="pt-sp${e.hurt ? " on" : ""}" data-pt="atkSp" data-v="${esc(e.sp)}"><span>${icon(X.species.find((s) => s.sp === e.sp) || {})}</span><b>${esc(e.th)}</b></div>`).join("")}</div>`;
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
    return `${r("cardKey", "⌨️", "ปุ่มเปิดสมุดสัตว์เลี้ยง (ผู้เล่น)", "กดอีกครั้งเพื่อปิด · หรือพิมพ์ /petbook", esc(String(s.cardKey).toUpperCase()))}
      ${r("atkKey", "⚔️", "ปุ่มสั่งสัตว์โจมตี (ผู้เล่น)", "หรือพิมพ์ /petattack · เว้นว่าง = ไม่มีปุ่ม", s.atkKey ? esc(String(s.atkKey).toUpperCase()) : "ไม่มี")}
      ${r("npcRangeM", "📡", "ระยะขึ้นป้าย \"F\" ที่ NPC", "", `${s.npcRangeM} ม.`)}
      <div class="sec h">อื่น ๆ</div>
      ${r("maxWild", "🌿", "สัตว์ป่าสูงสุดทั้งเซิร์ฟ", "กันเซิร์ฟหน่วง", `${s.maxWild} ตัว`)}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "สัตว์เลี้ยง"</div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    takeOpen();
    const warn = X.api ? "" : `<div class="pt-warn">⚠️ เซิร์ฟไม่มีระบบสัตว์ (Beast) ของ ArcaneMP: เรียกสัตว์ออกมาไม่ได้</div>`;
    return `<div class="pt">${warn}${tabs()}${tab === "egg" ? eggTab() : tab === "care" ? careTab() : tab === "loot" ? lootTab() : tab === "attack" ? attackTab() : tab === "wild" ? wildTab() : tab === "settings" ? settingsTab() : petsTab()}</div>`;
  }
  function askNum(title, cur, unit, lo, hi, fn) { SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" }); }
  function npcEdit(n) {
    const looks = X.looks.map(([id, l]) => `<div class="op" data-pick="look:${esc(id)}"><div>${esc(l)}</div>${id === n.look ? '<span class="ck">✓</span>' : ""}</div>`).join("");
    const kinds = Object.entries(KIND).map(([k, [ic, l]]) => `<div class="op" data-pick="kind:${k}"><div>${ic} ${l}</div>${k === n.kind ? '<span class="ck">✓</span>' : ""}</div>`).join("");
    const buys = n.kind !== "shop" ? `<h4 style="margin-top:12px">รับซื้อชนิด (ไม่เลือก = ทุกชนิด)</h4><div class="pt-grid">${X.species.map((s) => `<div class="pt-sp${n.buys && n.buys.includes(s.sp) ? " on" : ""}" data-pick="buy:${esc(s.sp)}"><span>${icon(s)}</span><b>${esc(s.th)}</b></div>`).join("")}</div>` : "";
    SX.openSheet(`<h4>${kindOf(n)[0]} แก้ NPC ร้านสัตว์</h4>
      <div class="op" data-pick="name"><div>ชื่อร้าน<small style="display:block;color:var(--t8d8d94, #8d8d94)">${esc(n.name)}</small></div><span class="ch">›</span></div>
      <div class="op" data-pick="here"><div>ย้ายมาตรงที่ฉันยืน</div></div>
      <div class="op" data-pick="goto"><div>ไปที่ร้าน</div></div>
      <h4 style="margin-top:12px">ร้านนี้</h4>${kinds}
      <h4 style="margin-top:12px">หน้าตา NPC</h4><div style="max-height:180px;overflow-y:auto">${looks}</div>${buys}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อร้าน", "ขึ้นตอนเดินเข้าใกล้และบนหน้าร้าน (ภาษาไทยได้ · ไม่เกิน 30 ตัว)", n.name, (t) => { if (!t.trim()) return false; act("npcSet", { id: n.id, name: t.trim() }); }, { value: n.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "goto") { act("npcGoto", { id: n.id }); return; }
      if (v.startsWith("kind:")) { n.kind = v.slice(5); act("npcSet", { id: n.id, kind: n.kind }); npcEdit(n); return false; }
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
    if (a === "compKill") { SX.askText("ลบสัตว์ของผู้เล่น", `ลบ ${d.nm} ถาวร ผู้เล่นจะไม่ได้อะไรคืน?`, null, () => act("compKill", { sid: d.sid, id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "compYear") { act("compCfg", { byYear: !(X.comp && X.comp.byYear !== false) }); return true; }
    if (a === "atkOn") { act("compCfg", { atkOn: !(X.comp && X.comp.atkOn !== false) }); return true; }
    if (a === "atkSp") { const e = ((X.comp || {}).eggSp || []).find((x) => x.sp === d.v); if (e) act("compCfg", { atkSp: { [d.v]: !e.hurt } }); return true; }
    if (a === "compEgg") { act("compCfg", { eggOn: !(X.comp && X.comp.eggOn !== false) }); return true; }
    if (a === "comp") {
      const C = X.comp || {};
      if (d.v.startsWith("year:")) { const sp = d.v.slice(5), e = (C.eggSp || []).find((x) => x.sp === sp) || {}; askNum("ฟักได้ตั้งแต่ชั้นปี", (C.years || {})[sp] || e.year || 1, "", 1, 7, (n) => act("compCfg", { years: { [sp]: n } })); return true; }
      if (d.v.startsWith("snd:")) { const k = d.v.slice(4); SX.askText("ชื่อเสียงของเกม", "เช่น ui_loot_pickup · ลองก่อนด้วย /petsound ชื่อ · เว้นว่าง = ใช้เสียงในสมุด", "ui_loot_pickup", (v) => { act("compCfg", { snd: { [k]: String(v || "").trim() } }); }, { value: (C.snd || {})[k] || "", ok: "บันทึก", max: 80 }); return true; }
      if (d.v.startsWith("gait:")) { const sp = d.v.slice(5), G = ["walk", "jog", "sprint"], e = (C.eggSp || []).find((x) => x.sp === sp) || {}; act("compCfg", { gait: { [sp]: G[(G.indexOf(e.gait || "jog") + 1) % 3] } }); return true; }  // v1.13.0 กดวน เดิน → วิ่งเหยาะ → วิ่งเร็ว
      if (d.v.startsWith("odds:")) { const sp = d.v.slice(5); askNum("โอกาส (น้ำหนักสุ่ม)", (C.odds || {})[sp] || 0, "", 0, 100, (n) => act("compCfg", { odds: { [sp]: n } })); return true; }
      const sm = /^(starOdds|starGood|starRare):([0-2])$/.exec(d.v);
      if (sm) { askNum(`${"★".repeat(+sm[2] + 1)} ${{ starOdds: "โอกาสได้ตอนฟัก (น้ำหนักสุ่ม)", starGood: "ของดีเพิ่ม", starRare: "ของหายากเพิ่ม" }[sm[1]]}`, (C[sm[1]] || [])[sm[2]] || 0, sm[1] === "starOdds" ? "" : "%", 0, 100, (n) => act("compCfg", { [sm[1]]: { [sm[2]]: n } })); return true; }
      const L = { atkPct: ["แรงเริ่มต้น", "%", 0, 90], atkLv: ["แรงเพิ่มต่อ Lv", "%", 0, 50], atkStar: ["แรงเพิ่มต่อดาว", "%", 0, 50], atkMax: ["แรงสุดไม่เกิน", "%", 0, 90], atkCool: ["พักก่อนสั่งใหม่", "วินาที", 1, 3600], atkRangeM: ["ระยะที่สั่งได้", "เมตร", 3, 50], atkFeed: ["ความอิ่มที่เสียต่อครั้ง", "%", 0, 50], bookFeed: ["อยู่ในสมุด / ออฟไลน์ หิวต่อชั่วโมง", "%", 0, 100], dayCap: ["หาของได้สูงสุดต่อวัน (0 = ไม่จำกัด)", "ชิ้น", 0, 1000], honeyPrice: ["ราคาน้ำผึ้งฟีนิกซ์", "", 0, 1e7], honeyTrade: ["แลกด้วยของหายาก (0 = ปิด)", "ชิ้น", 0, 100], honeyDays: ["กันตายนาน", "วัน", 0.1, 60], honeyCool: ["ตัวเดิมกินซ้ำได้ทุก", "วัน", 0, 365], eggPrice: ["ราคาไข่", "", 0, 1e7], medPrice: ["ราคายา", "", 0, 1e7], maxComp: ["เก็บสัตว์ได้สูงสุดต่อคน", "ตัว", 1, 200], leashM: ["เดินห่างเกินเท่านี้ = เก็บเข้าสมุด", "เมตร", 3, 500], hatchMin: ["เวลาฟักไข่", "นาที", 0, 1440], gFeed: ["พาออกมาเดิน หิวต่อชั่วโมง", "%", 0, 600], gPlay: ["หลอดสนุกลดต่อชั่วโมง", "%", 0, 600], gBrush: ["หลอดสะอาดลดต่อชั่วโมง", "%", 0, 600], careAdd: ["กดดูแล 1 ครั้ง เพิ่มหลอด", "%", 1, 100], bandLo: ["ช่วงพอดี ต่ำสุด", "%", 0, 99], bandHi: ["ช่วงพอดี สูงสุด", "%", 1, 100], happyUp: ["ความสุขขึ้นต่อชั่วโมง", "%", 0, 100], happyDown: ["ความสุขลดต่อชั่วโมง ต่อหลอดที่หลุดช่วง", "%", 0, 100], dieMin: ["ความสุข 0% นานเท่านี้ = ตาย", "นาที", 1, 1440], dropMin: ["หาของมาให้ทุก", "นาที", 1, 1440] }[d.v];
      if (L) askNum(L[0], C[d.v], L[1], L[2], L[3], (n) => act("compCfg", { [d.v]: n }));
      return true;
    }
    if (a === "npcAdd") { act("npcAdd", { kind: d.v }); return true; }
    if (a === "npcEdit") { const n = X.npcs.find((x) => x.id === d.id); if (n) npcEdit({ ...n, buys: [...(n.buys || [])] }); return true; }
    if (a === "npcGoto") { act("npcGoto", { id: d.id }); return true; }
    if (a === "npcDel") { SX.askText("ลบ NPC", "ลบ NPC นี้?", null, () => act("npcDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "preset") { SX.askText("ใช้ราคาแนะนำ", "ราคารับซื้อของธรรมดา: ธรรมดา 10 · กลาง 20 · หายาก 35 · ตำนาน 60 (ของดี x3 · ของหายาก x10) · อาหาร 5", null, () => act("preset", {}), { ok: "ใช้ราคานี้" }); return true; }
    if (a === "drop") {
      const D = X.drop || {};
      if (d.v === "good") askNum("โอกาสเป็นของดี", D.good, "%", 0, 100, (n) => act("dropCfg", { good: n }));
      if (d.v === "rare") askNum("โอกาสเป็นของหายาก", D.rare, "%", 0, 100, (n) => act("dropCfg", { rare: n }));
      return true;
    }
    if (a === "price") { askNum("ราคาอาหารสัตว์", X[d.v], X.currency, 0, 1000000, (n) => act("prices", { [d.v]: n })); return true; }
    if (a === "wsp") { wildSp = d.v; wildBaby = false; SX.renderAll(); return true; }
    if (a === "wbaby") { wildBaby = d.v === "1"; SX.renderAll(); return true; }
    if (a === "wn") { wildN = Math.max(1, Math.min(10, wildN + Number(d.v))); SX.renderAll(); return true; }
    if (a === "wildSpawn") { act("wildSpawn", { sp: wildSp, baby: wildBaby, count: wildN }); return true; }
    if (a === "wildGoto") { act("wildGoto", { id: d.id }); return true; }
    if (a === "wildDel") { act("wildDel", { id: d.id }); return true; }
    if (a === "wildClear") { SX.askText("ลบสัตว์ป่าทั้งหมด", "ลบสัตว์ป่าที่เสกไว้ทั้งเซิร์ฟ?", null, () => act("wildClear", {}), { ok: "ลบทั้งหมด", danger: true }); return true; }
    if (a === "set") {
      const s = X.settings;
      if (d.v === "maxWild") askNum("สัตว์ป่าสูงสุดทั้งเซิร์ฟ", s.maxWild, "ตัว", 0, 500, (n) => act("settings", { maxWild: n }));
      if (d.v === "npcRangeM") askNum("ระยะขึ้นป้าย F", s.npcRangeM, "ม.", 1, 20, (n) => act("settings", { npcRangeM: n }));
      if (d.v === "atkKey") SX.askText("ปุ่มสั่งสัตว์โจมตี", "a-z, 0-9, f1-f12, insert, end, pageup, pagedown · เว้นว่าง = ไม่มีปุ่ม", String(s.atkKey || "n"), (v) => { act("settings", { atkKey: String(v || "").trim().toLowerCase() }); }, { value: String(s.atkKey || ""), ok: "บันทึก" });
      if (d.v === "cardKey") SX.askText("ปุ่มเปิดสมุดสัตว์เลี้ยง", "a-z, 0-9, f1-f12, insert, end, pageup, pagedown (ห้ามซ้ำ F, F5, Home)", String(s.cardKey), (v) => { v = String(v).trim().toLowerCase(); if (!/^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|insert|end|pageup|pagedown)$/.test(v) || ["f", "f5", "e"].includes(v)) { SX.toast("ใช้ปุ่มนี้ไม่ได้", false); return false; } act("settings", { cardKey: v }); }, { value: String(s.cardKey), ok: "บันทึก" });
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
