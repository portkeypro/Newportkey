// =====================================================================
// Portkey_Effects: หน้า 🎬 ชุดเอฟเฟกต์ ในเมนู ADMIN (sixski-admin · โหลดผ่าน sixski-bridge.js)  v2.0.0
// v2.0.0 ชุดท่าทาง: แต่ละขั้นซ้อน ✋ ของในมือ + ✨ เอฟเฟกต์ + 🔊 เสียง ได้ · หน้า 🔊 คลังเสียง / ✨ คลังเอฟเฟกต์ อยู่ในหน้านี้
// v1.3.0 เพิ่ม 📦 ของโผล่ (โมเดล SM_ / Blueprint BP_ + ติดเอฟเฟกต์/เสียง) · 🧩 ชุดรวม
// v1.1.0 เพิ่มหน้า 🔊 เสียง · ✨ เอฟเฟกต์ ใน 📚 คลัง (แท็บของ Portkey_Bag) ไว้ค้นของที่ใช้จัดชุดได้
// เมนูย่อย: 🎞️ ท่าทาง · 🔊 เสียง · ✨ เอฟเฟกต์ · ✋ ของในมือ · 📦 ของโผล่ · 🩸 สถานะ · 🧩 ชุดรวม
// สร้าง "ชุด" ไว้ที่นี่ แล้วไปเลือกใช้ที่ 🌱 ฟาร์ม (และระบบอื่นในอนาคต)
// ช่องเลือก (dropdown) ใช้ของ Portkey_Admin (สีตามธีม · ค้นหาได้)
// =====================================================================
(() => {
  const A = window.PKFxAdmin || window.PKAdmin;
  const esc = A.esc, P = A.P;
  const X = () => (A.S && A.S.ext && A.S.ext.fxlib) || null;
  const act = (type, data) => A.act(`fxlib.${type}`, data);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const TAB = "fxlib";
  const SOUND_BASE = "/Portkey_Effects/ui/sounds/";
  const shortName = (p) => (p ? p.slice(p.lastIndexOf("/") + 1).split(".")[0] : "");

  const KIND = {
    anim: { t: "🎞️ ท่าทาง", one: "ขั้น", max: 6, desc: "ต่อท่าจาก 📚 คลัง (คลังของเซิร์ฟ) ได้สูงสุด 6 ขั้น · แต่ละขั้นใส่ 🎞️ ท่า + ✋ ของในมือ + ✨ เอฟเฟกต์ + 🔊 เสียง ได้พร้อมกัน (ไม่ใส่ก็ได้) · ตัดที่กี่วินาที วนกี่รอบ · เล่นต่อกันทีละขั้น · ขั้นถัดไปไม่ใส่ของ = ของหายตอนขั้นนั้นเริ่ม", def: () => ({ clip: "", sec: 2, loop: 1, d: 0 }) },
    snd: { t: "🔊 เสียง", one: "เสียง", max: 8, desc: "เสียงหลายอันในชุดเดียว เลือกเวลาเริ่ม ความดัง และตัดช่วงไฟล์ได้ · ใส่ไฟล์ mp3 ของเราเองได้ที่โฟลเดอร์ Portkey_Effects/ui/sounds/ (ขึ้นเป็น 📁)", def: () => ({ file: "", vol: 70, from: 0, to: 0, d: 0 }) },
    fx: { t: "✨ เอฟเฟกต์", one: "เอฟเฟกต์", max: 8, desc: "เอฟเฟกต์ของเกม ขึ้นที่ตัวเรา / ตรงหน้า / ตรงจุด (เช่น กระถาง) · เลือกขนาด เวลาเริ่ม และนานกี่วินาที", def: () => ({ path: "", scale: 1, sec: 2, where: "me", d: 0 }) },
    hand: { t: "✋ ของในมือ", one: "ชิ้น", max: 2, desc: "ถือได้สูงสุด 2 ชิ้น (🤚 ซ้าย + ✋ ขวา) หรือ 1 ชิ้นแบบ 🙌 ถือ 2 มือ · ของจะหายไปเองเมื่อครบเวลา · ของดึงจาก 📚 คลัง › ✋ ของในมือ", def: () => ({ prop: "", hand: "r", scale: 1, sec: 3, d: 0 }) },
    obj: { t: "📦 ของโผล่", one: "ชิ้น", max: 4, desc: "ของจากเกมโผล่ขึ้นมาในโลกแป๊บหนึ่งแล้วหายไปเอง ทุกคนแถวนั้นเห็น · 🗿 โมเดล (SM_) ขึ้นแน่นอน · ⚙️ Blueprint (BP_) บางชิ้นขยับเองได้ แต่บางชิ้นไม่ขึ้น · ติด ✨ เอฟเฟกต์ / 🔊 เสียง ไปกับของได้ · หมุนด้วยวงแหวนใน 🎛️ ตั้งค่าชุดนี้ในเกม", def: () => ({ model: "", where: "front", f: 0, u: 0, yaw: 0, pitch: 0, scale: 1, sec: 3, d: 0, move: "still", amt: 0, att: [] }) },
    st: { t: "🩸 สถานะ", one: "ผล", max: 8, desc: "เล่นหลังงานจบ (เช่น เก็บเสร็จ) · โดนเฉพาะคนที่ทำ · 🎲 สุ่มตามโอกาส · 🧤 มีของกันในกระเป๋า = ไม่โดน", def: () => ({ k: "msg", v: "", d: 0 }) },
    combo: { t: "🧩 ชุดรวม", one: "ส่วน", max: 6, desc: "รวมชุด ท่า + เสียง + เอฟเฟกต์ + ของในมือ + ของโผล่ + สถานะ ไว้เป็นชุดเดียว (แบบละ 1 ชุด) · เลือกชุดรวมที่ฟาร์มช่องเดียวจบ · ถ้าเลือกชุดรวม ช่องแยกแต่ละแบบจะไม่ถูกใช้", def: () => ({ k: "snd", id: "", d: 0 }) },
  };
  const ST = [["msg", "💬 ข้อความกลางจอ", ""], ["hp", "💔 ลดเลือด", "HP"], ["blur", "🌀 จอมัว", "วิ"], ["shake", "📳 จอสั่น", "วิ"], ["anim", "🎞️ เล่นชุดท่า", ""]];
  const WHERE = [["me", "ที่ตัวเรา"], ["front", "ตรงหน้า"], ["spot", "ตรงจุด (กระถาง)"]];
  const HANDS = [["l", "🤚", "ซ้าย"], ["r", "✋", "ขวา"], ["both", "🙌", "2 มือ"]];
  const MOVES = [["still", "นิ่ง", 0], ["bob", "ลอยขึ้นลง", 5], ["spin", "หมุน", 90], ["tilt", "เอียงหัวลง (แบบบัว)", 35], ["grow", "โผล่ขึ้นจากพื้น", 60]];
  const CK = [["anim", "🎞️ ท่าทาง"], ["snd", "🔊 เสียง"], ["fx", "✨ เอฟเฟกต์"], ["hand", "✋ ของในมือ"], ["obj", "📦 ของโผล่"], ["st", "🩸 สถานะ (หลังงานจบ)"]];
  // จุดที่เอฟเฟกต์ติดกับของ (ซม. เทียบกับของ) · ปรับละเอียดได้ใน 🎛️ ตั้งค่าชุดนี้ในเกม
  const APOS = [["mid", "กลางของ", 0, 0], ["top", "ด้านบน", 0, 40], ["bottom", "ด้านล่าง", 0, -20], ["front", "ปาก / ด้านหน้า", 40, 10]];
  const aposOf = (a) => (APOS.find((p) => p[2] === (a.fo || 0) && p[3] === (a.fu || 0) && !a.fr) || [""])[0];

  let kind = "anim", q = "", sel = {}, draft = null, dirty = false;

  // ---------------- ตัวช่วย ----------------
  const sets = (k) => ((X() && X().sets) || {})[k || kind] || [];
  const cur = () => sets().find((s) => s.id === sel[kind]) || null;
  function ensureDraft() {
    const c = cur();
    if (draft && draft.__kind === kind && draft.id === (c ? c.id : draft.id) && (c || draft.__new)) return draft;
    draft = c ? { ...clone(c), __kind: kind } : null;
    dirty = false;
    return draft;
  }
  const opt = (v, t, s) => `<option value="${esc(v)}" ${v === s ? "selected" : ""}>${esc(t)}</option>`;
  const pathOpts = (list, sel0, none) => {
    const known = !sel0 || list.some((x) => x.path === sel0);
    const cats = [...new Set(list.map((x) => x.cat || ""))];
    const one = (x) => opt(x.path, x.name, sel0);
    return `<option value="">${esc(none)}</option>${known ? "" : opt(sel0, `(เดิม) ${shortName(sel0)}`, sel0)}${cats.length > 1 ? cats.map((c) => `<optgroup label="${esc(c || "อื่น ๆ")}">${list.filter((x) => (x.cat || "") === c).map(one).join("")}</optgroup>`).join("") : list.map(one).join("")}`;
  };
  const itemLen = (k, it) => (k === "combo" ? comboLen(it) : k === "anim" ? it.sec * it.loop : k === "snd" ? (it.to > it.from ? it.to - it.from : 1.5) : k === "st" ? (it.k === "blur" || it.k === "shake" ? Number(it.v) || 1 : 1) : it.sec || 1);
  function comboLen(it) { if (it.k === "st") return 1; if (String(it.id || "").startsWith("lib:")) return it.k === "snd" ? 1.5 : it.k === "fx" ? 2 : 3; const l = (((X() || {}).lens || {})[it.k] || {})[it.id]; return Number(l) || 1; }
  function timeline(k, d) {
    let t = 0;
    const blocks = d.items.map((it, i) => {
      const start = k === "anim" ? (t += it.d, t) : it.d, len = itemLen(k, it);
      if (k === "anim") t += len;
      return { i, start, len, name: nameOf(k, it) };
    });
    const total = Math.max(1, ...blocks.map((b) => b.start + b.len));
    return `<div class="fx-tl"><div class="fx-tlbar">${blocks.map((b) => `<span class="fx-blk c${b.i % 6}" style="left:${(b.start / total) * 100}%;width:${Math.max(2, (b.len / total) * 100)}%" title="${esc(b.name)} · ${b.start.toFixed(1)}–${(b.start + b.len).toFixed(1)} วิ">${b.i + 1}</span>`).join("")}</div>
      <div class="fx-tlax"><span>0 วิ</span><span>แถบเวลา · ชุดนี้ยาว ${total.toFixed(1)} วิ</span><span>${total.toFixed(1)} วิ</span></div></div>`;
  }
  function nameOf(k, it) {
    const x = X();
    if (k === "anim") {
      const a = it.clip ? ((x.anims.find((y) => y.path === it.clip) || {}).name || shortName(it.clip)) : "";
      const p = it.prop ? ((x.props.find((y) => y.path === it.prop) || {}).name || shortName(it.prop)) : "";
      return [a, p].filter(Boolean).join(" + ") || "(ยังไม่เลือก)";
    }
    if (k === "snd") { const e = x.sounds.find((y) => y.file === it.file); return e ? e.name : it.file || "(ยังไม่เลือก)"; }
    if (k === "fx") { const e = x.fx.find((y) => y.path === it.path); return e ? e.name : shortName(it.path) || "(ยังไม่เลือก)"; }
    if (k === "hand") { const e = x.props.find((y) => y.path === it.prop); return e ? e.name : shortName(it.prop) || "(ยังไม่เลือก)"; }
    if (k === "obj") return it.model ? `${/\/BP_[^/]*$|_C$/.test(it.model) ? "⚙️" : "🗿"} ${modelName(it.model)}` : "(ยังไม่เลือก)";
    if (k === "combo") { const c = CK.find((y) => y[0] === it.k); const st = sets(it.k).find((y) => y.id === it.id); return `${c ? c[1] : it.k}: ${st ? st.name : "(ยังไม่เลือก)"}`; }
    return (ST.find((s) => s[0] === it.k) || ST[0])[1];
  }
  const num = (attr, v, w, step, extra) => `<input type="number" ${attr} value="${esc(v)}" step="${step || 0.1}" min="0" style="width:${w || 64}px" ${extra || ""}>`;

  // v2.1.0 🧩 ชุดรวม: ชุดที่สร้างไว้ + 📚 จากคลัง (เสียง เอฟเฟกต์ ท่า ของในมือ) ไม่ต้องสร้างชุดก่อน
  const LIB_PRE = "lib:";
  const LIB_HANDS = [["", "ตามคลัง"], ["r", "✋ มือขวา"], ["l", "🤚 มือซ้าย"], ["both", "🙌 สองมือ"]];   // v2.1.1 ของในมือจากคลังในชุดรวม
  function libOf(k) {
    const x = X() || {};
    if (k === "snd") return (x.sounds || []).map((s) => ({ v: s.file, n: s.name }));
    if (k === "fx") return (x.fx || []).map((s) => ({ v: s.path, n: s.name }));
    if (k === "anim") return (x.anims || []).map((s) => ({ v: s.path, n: s.name }));
    if (k === "hand") return (x.props || []).map((s) => ({ v: s.path, n: s.name }));
    return [];
  }
  function comboOpts(it) {
    const mine = sets(it.k), lib = libOf(it.k);
    const a = mine.map((s) => opt(s.id, s.name, it.id)).join("");
    const b = lib.map((e) => opt(LIB_PRE + e.v, `📚 ${e.n}`, it.id)).join("");
    if (!lib.length) return a;
    return `${mine.length ? `<optgroup label="ชุดที่สร้างไว้">${a}</optgroup>` : ""}<optgroup label="📚 จากคลัง">${b}</optgroup>`;
  }
  function comboTry(i, menuOnly) {   // ▶ ลองส่วนเดียวของชุดรวม · เสียงจากคลัง = ฟังในเมนู
    const it = draft && draft.items[Number(i)]; if (!it || !it.id) return;
    if (it.k === "snd" && it.id.startsWith(LIB_PRE)) {
      try { if (audio) audio.pause(); audio = new Audio(SOUND_BASE + it.id.slice(LIB_PRE.length)); audio.volume = 0.7; audio.play().catch(() => {}); } catch { /* ไม่เป็นไร */ }
      return;
    }
    const set = { name: draft.name, items: [{ k: it.k, id: it.id, d: 0, ...(it.hand !== undefined ? { hand: it.hand } : {}) }] };
    if (!menuOnly && it.k !== "snd" && typeof A.miniPlay === "function") A.miniPlay({ seconds: Math.max(2, Math.ceil(comboLen(it)) + 1), title: "▶ ลองส่วนนี้บนตัวคุณ", label: draft.name, onStop: () => act("stopTry", {}) });
    act("setTry", { kind: "combo", set });
  }

  // ---------------- แถวของแต่ละชนิด ----------------
  function rowCells(k, it, i) {
    const x = X(), f = (field) => `data-fx-f="${i}:${field}"`;
    if (k === "anim") return `<span><select ${f("clip")} data-search="1">${pathOpts(x.anims, it.clip, "(เลือกท่า)")}</select></span>
      <span>${num(f("sec"), it.sec, 60)}</span><span>${num(f("loop"), it.loop, 52, 1)}</span><span>${num(f("d"), it.d, 60)}</span>`;
    if (k === "snd") return `<span class="row"><select ${f("file")} data-search="1"><option value="">(เลือกเสียง)</option>${x.sounds.map((s) => opt(s.file, s.name, it.file)).join("")}</select><button class="btn alt mini" data-fx-hear="${i}" title="ฟังในเมนู">🔊</button></span>
      <span>${num(f("vol"), it.vol, 56, 5)} %</span><span class="row">${num(f("from"), it.from, 52)}–${num(f("to"), it.to, 52)}</span><span>${num(f("d"), it.d, 60)}</span>`;
    if (k === "fx") return `<span><select ${f("path")} data-search="1">${pathOpts(x.fx, it.path, "(เลือกเอฟเฟกต์)")}</select></span>
      <span>${num(f("scale"), it.scale, 56)} ×</span><span>${num(f("sec"), it.sec, 56)}</span>
      <span><select ${f("where")}>${WHERE.map(([v, t]) => opt(v, t, it.where)).join("")}</select></span><span>${num(f("d"), it.d, 60)}</span>`;
    if (k === "hand") return `<span style="display:flex;gap:4px;align-items:center"><select ${f("prop")} data-search="1" style="flex:1;min-width:0">${pathOpts(x.props, it.prop, "(เลือกของ)")}</select>${it.own ? `<span class="tagc" title="ปรับการถือเฉพาะชุดนี้แล้ว (ตั้งใน 🎛️ ตั้งค่าชุดในเกม)">🖐️ ✓</span>` : ""}</span>
      <span class="fx-hands">${HANDS.map(([v, ic, t]) => `<button class="fx-hand ${it.hand === v ? "on" : ""}" data-fx-hand="${i}:${v}"><b>${ic}</b><small>${t}</small></button>`).join("")}</span>
      <span>${num(f("scale"), it.scale, 56)} ×</span><span>${num(f("sec"), it.sec, 56)}</span><span>${num(f("d"), it.d, 60)}</span>`;
    if (k === "obj") {
      const bp = /\/BP_[^/]*$|_C$/.test(it.model || "");
      return `<span style="display:flex;gap:4px;align-items:center;min-width:0"><button class="btn alt mini" data-fx-pick="${i}" title="เลือกของจากรายชื่อของเกม" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left">${esc(nameOf("obj", it))}</button>${bp ? `<span class="tagc" title="Blueprint บางชิ้นไม่ขึ้นในเกม · กด ▶ ลองก่อน">⚠️ ทดลอง</span>` : ""}</span>
      <span><select ${f("where")}>${WHERE.map(([v, t]) => opt(v, t, it.where)).join("")}</select></span>
      <span>${num(f("scale"), it.scale, 56, 0.05)} ×</span><span>${num(f("sec"), it.sec, 56)}</span>
      <span><select ${f("move")}>${MOVES.map(([v, t]) => opt(v, t, it.move)).join("")}</select></span><span>${num(f("d"), it.d, 60)}</span>`;
    }
    if (k === "combo") {
      const used = new Set(draft.items.filter((y, j) => j !== i).map((y) => y.k));
      return `<span><select ${f("k")}>${CK.filter(([v]) => v === it.k || !used.has(v)).map(([v, t]) => opt(v, t, it.k)).join("")}</select></span>
      <span class="row" style="min-width:0"><select ${f("id")} data-search="1" data-live="fx-combo-${i}" style="flex:1;min-width:0"><option value="">(เลือกชุด)</option>${comboOpts(it)}</select>${it.k === "hand" && String(it.id || "").startsWith(LIB_PRE) ? `<select ${f("hand")} title="ถือมือไหน" style="flex:none;width:auto">${LIB_HANDS.map(([v, t]) => opt(v, t, it.hand || "")).join("")}</select>` : ""}${it.id ? `<button class="btn alt mini" data-fx-ctry="${i}" title="ลองส่วนนี้">▶</button>` : ""}</span>
      <span>${it.k === "st" ? `<span class="muted">หลังงานจบ</span>` : num(f("d"), it.d, 60)}</span>`;
    }
    // st
    const unit = (ST.find((s) => s[0] === it.k) || ST[0])[2];
    const val = it.k === "msg" ? `<input ${f("v")} value="${esc(it.v)}" maxlength="80" placeholder="เช่น หูอื้อ! แมนเดรกกรีดร้องใส่หู" style="width:100%">`
      : it.k === "anim" ? `<select ${f("v")} data-search="1"><option value="">(เลือกชุดท่า)</option>${sets("anim").map((s) => opt(s.id, s.name, it.v)).join("")}</select>`
      : `${num(f("v"), it.v, 64, it.k === "hp" ? 1 : 0.1)} ${unit}`;
    return `<span><select ${f("k")}>${ST.map(([v, t]) => opt(v, t, it.k)).join("")}</select></span><span>${val}</span><span>${num(f("d"), it.d, 60)}</span>`;
  }
  const HEAD = {
    anim: ["ท่า (คลังของเซิร์ฟ)", "ตัดที่ (วิ)", "วน (รอบ)", "รอก่อนเริ่ม (วิ)"],
    snd: ["เสียง", "ความดัง", "ตัดช่วงไฟล์ (วิ)", "เริ่มที่ (วิ)"],
    fx: ["เอฟเฟกต์ของเกม", "ขนาด", "นาน (วิ)", "ขึ้นที่", "เริ่มที่ (วิ)"],
    hand: ["ของในมือ", "มือ", "ขนาด", "ถือนาน (วิ)", "เริ่มที่ (วิ)"],
    st: ["ผล", "ค่า", "เริ่มที่ (วิ)"],
    obj: ["ของ (กดเพื่อเลือก)", "ขึ้นที่", "ขนาด", "อยู่นาน (วิ)", "ท่าขยับ", "เริ่มที่ (วิ)"],
    combo: ["แบบ", "ชุด", "เริ่มที่ (วิ)"],
  };
  const COLS = { anim: "34px minmax(0,1fr) 80px 70px 100px 36px", snd: "34px minmax(0,1fr) 90px 140px 80px 36px", fx: "34px minmax(0,1fr) 80px 70px 130px 80px 36px", hand: "34px minmax(0,1fr) 150px 80px 80px 80px 36px", st: "34px 170px minmax(0,1fr) 80px 36px", obj: "34px minmax(0,1fr) 130px 80px 70px 150px 80px 36px", combo: "34px 190px minmax(0,1fr) 90px 36px" };

  // ---------------- v2.0.0 ชุดท่าทาง: ของที่ซ้อนในขั้นนี้ (✋ ของในมือ · ✨ เอฟเฟกต์ · 🔊 เสียง) ----------------
  const FXW = [["me", "ที่ตัว"], ["front", "ตรงหน้า"]];
  function stepExtras(it, i) {
    const x = X(), f = (field) => `data-fx-f="${i}:${field}"`;
    return `<div class="fx-att fx-step">
      <span class="fx-sx"><b>✋</b><select ${f("prop")} data-search="1">${pathOpts(x.props, it.prop || "", "(ไม่ถือของ)")}</select>${it.prop ? `<select ${f("hand")}>${opt("r", "มือขวา", it.hand || "r")}${opt("l", "มือซ้าย", it.hand || "r")}</select>` : ""}</span>
      <span class="fx-sx"><b>✨</b><select ${f("fx")} data-search="1">${pathOpts(x.fx, it.fx || "", x.fxOn ? "(ไม่มีเอฟเฟกต์)" : "(เอฟเฟกต์ใช้ไม่ได้ในเซิร์ฟนี้)")}</select>${it.fx ? `<select ${f("fxWhere")}>${FXW.map(([v, t]) => opt(v, t, it.fxWhere || "me")).join("")}</select>${num(f("fxScale"), it.fxScale ?? 1, 52)} ×` : ""}</span>
      <span class="fx-sx"><b>🔊</b><select ${f("snd")} data-search="1"><option value="">(ไม่มีเสียง)</option>${x.sounds.map((s) => opt(s.file, s.name, it.snd || "")).join("")}</select>${it.snd ? `${num(f("vol"), it.vol ?? 70, 52, 5)} %<button class="btn alt mini" data-fx-hears="${i}" title="ฟังในเมนู">▶</button>` : ""}</span>
    </div>`;
  }

  // ---------------- v1.3.0 📦 ของที่ติดกับของโผล่ (✨ เอฟเฟกต์ / 🔊 เสียง สูงสุด 3) ----------------
  function attRows(it, i) {
    const x = X(), att = it.att || [], a = (j, field) => `data-fx-a="${i}:${j}:${field}"`;
    const rows = att.map((t, j) => `<div class="fx-att">
        <span>${t.t === "snd" ? "🔊" : "✨"}</span>
        ${t.t === "snd"
          ? `<span><select ${a(j, "file")} data-search="1"><option value="">(เลือกเสียง)</option>${x.sounds.map((s) => opt(s.file, s.name, t.file)).join("")}</select></span><span>${num(a(j, "vol"), t.vol, 56, 5)} %</span><span class="muted">ดังจากตัวของ</span>`
          : `<span><select ${a(j, "path")} data-search="1">${pathOpts(x.fx, t.path, "(เลือกเอฟเฟกต์)")}</select></span><span>${num(a(j, "scale"), t.scale, 56)} ×</span><span><select ${a(j, "pos")}>${aposOf(t) ? "" : `<option value="" selected>ปรับเองในเกม</option>`}${APOS.map(([v, tt]) => opt(v, tt, aposOf(t))).join("")}</select></span>`}
        <span class="row">เริ่มหลังโผล่ ${num(a(j, "d"), t.d, 56)} วิ</span>
        <button class="btn alt mini" data-fx-arm="${i}:${j}" title="เอาออก">✕</button></div>`).join("");
    return `<div class="fx-atts"><span class="muted">ติดไปกับของชิ้นนี้ (ขยับตามของ)</span>${rows}
      ${att.length < 3 ? `<span class="row"><button class="btn alt mini" data-fx-aadd="${i}:fx">➕ ✨ ติดเอฟเฟกต์</button><button class="btn alt mini" data-fx-aadd="${i}:snd">➕ 🔊 ติดเสียง</button></span>` : ""}</div>`;
  }

  // ---------------- v1.3.0 ตัวเลือกของ (รายชื่อโมเดล/Blueprint ทั้งเกม จากไฟล์ของ Portkey_Props) ----------------
  const CAT_BASE = "/Portkey_Props/ui/catalog/";
  const PICK_MAX = 120;
  let pick = null;   // { i, src: "sm" | "bp", q, path }
  const models = { sm: null, bp: null }, mLoading = {};
  const niceName = (f) => f.replace(/^(SM|BP)_/, "").replace(/_/g, " ").trim();
  function modelName(p) {
    for (const k of ["sm", "bp"]) { const e = (models[k] || []).find((y) => y.p === p); if (e) return e.n; }
    return niceName(shortName(p).replace(/_C$/, ""));
  }
  function loadScript(src) { return new Promise((ok) => { const sc = document.createElement("script"); sc.src = src; sc.onload = () => ok(true); sc.onerror = () => ok(false); document.head.appendChild(sc); }); }
  function loadModels(src) {
    if (models[src]) return Promise.resolve(models[src]);
    if (mLoading[src]) return mLoading[src];
    mLoading[src] = (async () => {
      if (!window.PKPropsIndex && !(await loadScript(CAT_BASE + "index.js"))) { models[src] = []; return []; }
      const cats = ((window.PKPropsIndex || {}).cats || []).filter((c) => (src === "bp" ? c.bp : !c.bp));
      await Promise.all(cats.map((c) => ((window.PKPropsCat || {})[c.id] ? true : loadScript(CAT_BASE + c.file))));
      const out = [];
      for (const c of cats) {
        const raw = (window.PKPropsCat || {})[c.id]; if (!raw) continue;
        if (Array.isArray(raw)) { for (const x of raw) if (x && x.p) out.push({ p: x.p, n: x.n || niceName(shortName(x.p)), d: c.th }); continue; }
        for (const [di, f] of raw.items) { const dir = raw.dirs[di]; out.push({ p: `/Game/${dir}/${f}.${f}${c.bp ? "_C" : ""}`, n: niceName(f), d: `${c.th} · ${dir.split("/").slice(1, 3).join(" / ")}` }); }
      }
      const seen = new Set();
      models[src] = out.filter((x) => (seen.has(x.p) ? false : seen.add(x.p)));
      return models[src];
    })();
    return mLoading[src];
  }
  function pickerBox() {
    if (!pick || !draft || kind !== "obj" || !draft.items[pick.i]) return "";
    const list = models[pick.src];
    if (!list) { loadModels(pick.src).then(() => A.render()); }
    const qq = norm(pick.q).trim().split(/\s+/).filter(Boolean);
    const hit = (list || []).filter((e) => qq.every((w) => norm(e.n).includes(w) || norm(e.p).includes(w)));
    const cur = draft.items[pick.i].model;
    return `<div class="box fx-pick"><div class="row"><b>เลือกของให้แถวที่ ${pick.i + 1}</b><span style="flex:1"></span><button class="btn alt mini" data-fx-pickx="1">ปิด</button></div>
      <div class="row"><button class="pill ${pick.src === "sm" ? "on" : ""}" data-fx-psrc="sm">🗿 โมเดล (SM_)</button><button class="pill ${pick.src === "bp" ? "on" : ""}" data-fx-psrc="bp">⚙️ Blueprint (BP_) ⚠️ ทดลอง</button>
        <input id="fx-pq" class="fx-search" placeholder="🔍 ค้นชื่อ เช่น watering can, cauldron, waterwheel" value="${esc(pick.q)}" autocomplete="off" style="flex:1"></div>
      ${pick.src === "bp" ? `<div class="fp-warn">⚠️ Blueprint บางชิ้นเป็น "จุดของระบบเกม" (เช่น จุดที่ NPC มายืนรดน้ำ) เรียกมาเฉย ๆ จะไม่ขึ้น · ที่น่าจะขึ้นคือของที่ขยับเองได้ เช่น กังหันน้ำ น้ำตก · กด ▶ ลองก่อนทุกครั้ง</div>` : ""}
      <div id="fx-pres">${pickResults(list, hit, cur)}</div>
      <div class="row"><input id="fx-ppath" placeholder="หรือวางที่อยู่ไฟล์เอง: /Game/.../SM_Name.SM_Name หรือ /Game/.../BP_Name.BP_Name_C" value="${esc(pick.path || "")}" style="flex:1"><button class="btn alt mini" data-fx-ppath="1">ใช้ที่อยู่นี้</button></div></div>`;
  }
  function pickResults(list, hit, cur) {
    if (!list) return `<div class="muted" style="padding:8px">กำลังโหลดรายชื่อ…</div>`;
    if (!list.length) return `<div class="fp-warn">โหลดรายชื่อของไม่ได้ (ต้องมี Portkey_Props) · วางที่อยู่ไฟล์เองด้านล่างได้</div>`;
    return `<div class="muted">พบ ${hit.length}${hit.length > PICK_MAX ? ` · แสดง ${PICK_MAX} อันแรก พิมพ์ค้นเพื่อแคบลง` : ""}</div>
      <div class="fxl-list">${hit.slice(0, PICK_MAX).map((e) => `<button type="button" class="fxl-row fx-pk ${e.p === cur ? "on" : ""}" data-fx-pk="${esc(e.p)}"><div class="fxl-name"><b>${esc(e.n)}</b><small>${esc(e.d || "")} · ${esc(shortName(e.p))}</small></div></button>`).join("") || `<div class="muted" style="padding:10px">ไม่เจอที่ค้น</div>`}</div>`;
  }

  // ---------------- หน้า ----------------
  function page(k) {
    kind = k;
    const x = X();
    if (!x) return `<div class="box muted">กำลังโหลด…</div>`;
    const list = sets(k), ql = q.toLowerCase();
    if (!sel[k] && list[0]) sel[k] = list[0].id;
    if (sel[k] && !list.some((s) => s.id === sel[k]) && !(draft && draft.__new && draft.__kind === k)) sel[k] = list[0] ? list[0].id : "";
    const d = ensureDraft();
    const shown = list.filter((s) => !ql || s.name.toLowerCase().includes(ql));
    const used = x.used || {}, lens = (x.lens || {})[k] || {};
    const left = `<div class="box fx-list"><input id="fx-q" class="fx-search" placeholder="🔍 ค้นชื่อชุด" value="${esc(q)}" autocomplete="off">
      <div class="muted">${shown.length} ชุด${shown.length !== list.length ? ` จาก ${list.length}` : ""}</div>
      <div class="fx-items">${shown.map((s) => `<button type="button" class="fx-it ${s.id === sel[k] ? "on" : ""}" data-fx-sel="${esc(s.id)}"><b>${esc(s.name)}</b><small>${s.items.length} ${KIND[k].one}${lens[s.id] ? ` · ${lens[s.id]} วิ` : ""} · ${(used[s.id] || []).length ? `ใช้อยู่ ${(used[s.id] || []).length} ที่` : "ยังไม่ได้ใช้"}</small></button>`).join("") || `<div class="muted">${list.length ? "ไม่เจอชุดที่ค้น" : "ยังไม่มีชุด"}</div>`}</div>
      <button class="btn gold" data-fx-new="1">➕ สร้างชุดใหม่</button></div>`;
    if (!d) return hero(k) + `<div class="split fx-split">${left}<div class="box fp-empty"><span class="muted">เลือกชุดทางซ้าย · หรือกด ➕ สร้างชุดใหม่</span></div></div>`;
    const full = d.items.length >= KIND[k].max || (k === "hand" && d.items.some((it) => it.hand === "both"));
    const extra = k === "snd" ? `<div class="row fx-opt"><span class="muted">ใครได้ยิน</span>${[["me", "เฉพาะคนที่ทำ"], ["near", "คนรอบข้างด้วย"]].map(([v, t]) => `<button class="pill ${d.hear === v ? "on" : ""}" data-fx-set="hear:${v}">${t}</button>`).join("")}
        ${d.hear === "near" ? `<label>ในระยะ <input type="number" min="1" max="100" data-fx-s="range" value="${esc(d.range)}" style="width:60px"> เมตร</label>` : ""}</div>`
      : k === "st" ? `<div class="row fx-opt"><label>🎲 โอกาสเกิด <input type="number" min="0" max="100" data-fx-s="chance" value="${esc(d.chance)}" style="width:60px"> % ต่อครั้ง</label>
        <span class="muted">💔 เลือด</span>${[[true, "ไม่ให้ตาย (เหลือ 1)"], [false, "ตายได้"]].map(([v, t]) => `<button class="pill ${!!d.noDie === v ? "on" : ""}" data-fx-set="noDie:${v ? 1 : 0}">${t}</button>`).join("")}
        <label>🧤 ของกันได้ <select data-fx-s="guard" data-search="1"><option value="">(ไม่ใช้)</option>${(x.items || []).map((i) => opt(i.id, `${i.label} (${i.id})`, d.guard)).join("")}</select></label><span class="muted">ถ้ามีในกระเป๋า จะไม่โดน</span></div>` : "";
    const right = `<div class="box fx-edit">
        <div class="row"><input class="fp-name" data-fx-s="name" value="${esc(d.name)}" maxlength="40" style="flex:1">
          ${k === "anim" ? `<button class="btn ${d.auto ? "gold" : "alt"} mini" data-fx-auto="1" title="ชื่อชุด = ชื่อท่าต่อกัน">↺ ตั้งชื่อตามท่า</button>` : ""}
          ${d.__new ? "" : `<button class="btn alt mini" data-fx-copy="1">⧉ ทำสำเนา</button><button class="btn bad mini" data-fx-del="1">🗑️ ลบชุด</button>`}</div>
        <div class="muted">ใช้อยู่ที่: ${(used[d.id] || []).length ? (used[d.id] || []).map((u) => `<span class="fp-chip">${esc(u)}</span>`).join(" ") : "ยังไม่มีที่ไหนเลือกชุดนี้"}</div>
        ${timeline(k, d)}
        <div class="fx-tab"><div class="fx-row head" style="grid-template-columns:${COLS[k]}"><span>#</span>${HEAD[k].map((h) => `<span>${h}</span>`).join("")}<span></span></div>
          ${d.items.map((it, i) => `<div class="fx-row ${i % 2 ? "odd" : ""}" style="grid-template-columns:${COLS[k]}"><span class="fx-n c${i % 6}">${i + 1}</span>${rowCells(k, it, i)}<span><button class="btn alt mini" data-fx-rm="${i}" title="ลบแถวนี้">✕</button></span></div>${k === "obj" ? attRows(it, i) : k === "anim" ? stepExtras(it, i) : ""}`).join("")
          || `<div class="muted" style="padding:10px">${k === "hand" ? "ชุดนี้ไม่ถืออะไร · ตัวละครมือเปล่า" : `ยังไม่มี${KIND[k].one} · กด ➕ เพิ่ม`}</div>`}</div>
        <div class="row"><button class="btn alt" data-fx-add="1" ${full ? "disabled" : ""}>➕ เพิ่ม${KIND[k].one} (${d.items.length}/${KIND[k].max})</button></div>
        ${pickerBox()}
        ${extra}
        ${k === "obj" && x.woOn === false ? `<div class="fp-warn">เกมยังไม่มีคำสั่งวางของ (WorldObject) · ของโผล่จะไม่ขึ้น</div>` : ""}
        ${k === "obj" ? `<div class="muted">ขึ้นที่ "ตรงหน้า" = ห่างตัว 90 ซม. · ปรับความสูง เลื่อนหน้า/หลัง และหมุนด้วยวงแหวน 2 แกน ได้ใน 🎛️ ตั้งค่าชุดนี้ในเกม</div>` : ""}
        ${k === "fx" && !x.fxOn ? `<div class="fp-warn">เกมยังไม่บอกรายการเอฟเฟกต์ (Fx) · ลองใหม่หลังเซิร์ฟเปิดเสร็จ</div>` : ""}
        ${k === "anim" && !x.anims.length ? `<div class="fp-warn">ยังไม่มีท่าใน 📚 คลังของเซิร์ฟ · ไปที่ 📚 คลัง › ค้นจากไฟล์เกม แล้วกดเพิ่มเข้าคลังก่อน</div>` : ""}
        ${k === "hand" && !x.props.length ? `<div class="fp-warn">ยังไม่มีของใน 📚 คลัง › ✋ ของในมือ · เพิ่มเข้าคลังก่อน</div>` : ""}
        <div class="fp-savebar"><span class="muted">${dirty ? "แก้แล้ว (ยังไม่บันทึก)" : "ยังไม่มีอะไรแก้"}</span><span style="flex:1"></span>
          <button class="btn blue" data-fx-try="1">▶ ลองกับตัวเอง (ย่อหน้าต่าง)</button>
          <button class="btn alt" data-fx-game="1" title="เปิดแผงในเกม ปรับเวลา/ความดัง/การถือ ทีละชิ้นแล้วลองได้ทันที">🎛️ ตั้งค่าชุดนี้ในเกม</button>
          <button class="btn alt" data-fx-reset="1" ${dirty ? "" : "disabled"}>ยกเลิก</button><button class="btn gold" data-fx-save="1" ${dirty || d.__new ? "" : "disabled"}>💾 บันทึก</button></div></div>`;
    return hero(k) + `<div class="split fx-split">${left}${right}</div>`;
  }
  const hero = (k) => `<div class="fp-hero"><div><h2 class="fp-ttl">${KIND[k].t}</h2><div class="muted">${KIND[k].desc}</div><div class="muted">สร้างเป็น "ชุด" เก็บไว้ที่นี่ แล้วไปเลือกใช้ที่ 🌱 ฟาร์ม (ตอนเก็บ · ตั้งค่าพืช)${k === "anim" || k === "combo" ? " · หรือใส่ให้ไอเท็มในกระเป๋า: 🎒 กระเป๋า › ไอเท็ม › คำสั่งคลิกขวา › + เพิ่มผล › 🎬 เล่นชุด" : ""}</div></div></div>`;

  // ---------------- การกด ----------------
  const touch = () => { dirty = true; if (draft && kind === "anim" && draft.auto) draft.name = autoName(); };
  function autoName() { return draft.items.filter((x) => x.clip || x.prop).map((x) => nameOf("anim", x)).join(" › ").slice(0, 40) || draft.name; }
  const payload = () => { const s = clone(draft); delete s.__kind; delete s.__new; return s; };
  let audio = null;
  async function onClick(e, b, d) {
    if (libClick(d)) return true;
    if (d.fxSel) { if (dirty && !(await A.confirm("ทิ้งที่แก้ไว้ของชุดนี้?"))) return true; sel[kind] = d.fxSel; draft = null; pick = null; A.render(); return true; }
    if (d.fxNew) {
      if (dirty && !(await A.confirm("ทิ้งที่แก้ไว้ของชุดนี้?"))) return true;
      draft = { __kind: kind, __new: true, id: "", name: `ชุด${KIND[kind].t.replace(/^\S+\s/, "")}ใหม่`, items: kind === "hand" ? [] : [KIND[kind].def()], auto: kind === "anim", hear: "me", range: 15, chance: 100, noDie: true, guard: "" };
      sel[kind] = ""; dirty = true; A.render(); return true;
    }
    if (!draft) return false;
    if (d.fxAdd) {
      const it = KIND[kind].def();
      if (kind === "hand") it.hand = draft.items.some((x) => x.hand === "r") ? "l" : "r";
      if (kind === "combo") { const free = CK.find(([v]) => !draft.items.some((x) => x.k === v)); if (!free) return true; it.k = free[0]; }
      draft.items.push(it); touch();
      if (kind === "obj") pick = { i: draft.items.length - 1, src: (pick && pick.src) || "sm", q: (pick && pick.q) || "", path: "" };
      A.render(); return true;
    }
    if (d.fxRm !== undefined) { draft.items.splice(Number(d.fxRm), 1); pick = null; touch(); A.render(); return true; }
    // v1.3.0 📦 ของโผล่: เลือกของ · ติดเอฟเฟกต์/เสียง
    if (d.fxPick !== undefined) { const i = Number(d.fxPick), it = draft.items[i]; pick = pick && pick.i === i ? null : { i, src: it && /\/BP_[^/]*$|_C$/.test(it.model || "") ? "bp" : (pick && pick.src) || "sm", q: (pick && pick.q) || "", path: (it && it.model) || "" }; A.render(); return true; }
    if (d.fxPickx) { pick = null; A.render(); return true; }
    if (d.fxPsrc && pick) { pick.src = d.fxPsrc; A.render(); return true; }
    if (d.fxPk && pick) { const it = draft.items[pick.i]; if (it) { it.model = d.fxPk; touch(); } pick = null; A.render(); return true; }
    if (d.fxPpath && pick) {
      const v = String(pick.path || "").trim();
      if (!/^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(v)) { A.toast("ที่อยู่ต้องขึ้นต้นด้วย /Game/ เช่น /Game/.../SM_Name.SM_Name", false); return true; }
      const it = draft.items[pick.i]; if (it) { it.model = v; touch(); } pick = null; A.render(); return true;
    }
    if (d.fxAadd) {
      const [i, t] = d.fxAadd.split(":"); const it = draft.items[Number(i)]; if (!it) return true;
      it.att = it.att || []; if (it.att.length >= 3) return true;
      it.att.push(t === "snd" ? { t: "snd", file: "", vol: 70, d: 0 } : { t: "fx", path: "", scale: 1, fo: 0, fr: 0, fu: 0, yaw: 0, pitch: 0, d: 0 });
      touch(); A.render(); return true;
    }
    if (d.fxArm) { const [i, j] = d.fxArm.split(":").map(Number); const it = draft.items[i]; if (it && it.att) { it.att.splice(j, 1); touch(); A.render(); } return true; }
    if (d.fxHand) {
      const [i, h] = d.fxHand.split(":"); const it = draft.items[Number(i)]; if (!it) return true;
      it.hand = h;
      if (h === "both") draft.items = [it];
      else { const o = draft.items.find((x, j) => j !== Number(i)); if (o && o.hand === h) o.hand = h === "r" ? "l" : "r"; }
      touch(); A.render(); return true;
    }
    if (d.fxSet) { const [k, v] = d.fxSet.split(":"); draft[k] = k === "noDie" ? v === "1" : v; touch(); A.render(); return true; }
    if (d.fxAuto) { draft.auto = !draft.auto; touch(); A.render(); return true; }
    if (d.fxCtry !== undefined) { comboTry(d.fxCtry); return true; }   // v2.1.0
    if (d.fxHears !== undefined) {   // v2.0.0 ฟังเสียงของขั้นในชุดท่าทาง
      const it = draft.items[Number(d.fxHears)]; if (!it || !it.snd) return true;
      try { if (audio) audio.pause(); audio = new Audio(SOUND_BASE + it.snd); audio.volume = Math.min(1, (it.vol ?? 70) / 100); audio.play().catch(() => {}); } catch { /* ไม่เป็นไร */ }
      return true;
    }
    if (d.fxHear !== undefined) {
      const it = draft.items[Number(d.fxHear)]; if (!it || !it.file) return true;
      try { if (audio) audio.pause(); audio = new Audio(SOUND_BASE + it.file); audio.volume = Math.min(1, (it.vol || 70) / 100); if (it.from) audio.currentTime = it.from; audio.play().catch(() => {}); } catch { /* ไม่เป็นไร */ }
      return true;
    }
    if (d.fxGame) {
      if (typeof A.miniPlay !== "function") { A.toast("ต้องใช้ Portkey_Admin ที่ย่อหน้าต่างได้", false); return true; }
      act("editStart", { kind, id: draft.__new ? "" : draft.id, set: payload() });
      A.miniPlay({ persistent: true, title: "🎛️ ตั้งค่าชุดในเกม", label: draft.name, info: "ปรับในแผงขวา · ✔ บันทึก แล้วหน้าต่างนี้กลับมาเอง", onStop: () => act("editStop", {}) });
      return true;
    }
    if (d.fxTry) {
      const len = Math.max(2, Math.min(30, Math.ceil(timelineLen()) + 1));
      if (typeof A.miniPlay === "function") A.miniPlay({ seconds: len, title: "▶ ลองชุดบนตัวคุณ", label: draft.name, onStop: () => act("stopTry", {}) });
      act("setTry", { kind, set: payload() });
      return true;
    }
    if (d.fxReset) { draft = null; dirty = false; A.render(); return true; }
    if (d.fxSave) { act("setSave", { kind, id: draft.__new ? "" : draft.id, set: payload() }); return true; }
    if (d.fxCopy) { act("setCopy", { kind, id: draft.id }); return true; }
    if (d.fxDel) {
      const n = ((X().used || {})[draft.id] || []).length;
      if (await A.confirm(`ลบชุด "${draft.name}"?${n ? ` ตอนนี้ใช้อยู่ ${n} ที่ ที่เหล่านั้นจะกลับไปเป็น "(ไม่ใช้)"` : ""}`)) { act("setDelete", { kind, id: draft.id }); draft = null; dirty = false; }
      return true;
    }
    return false;
  }
  function timelineLen() { let t = 0, end = 0; for (const it of draft.items) { if (kind === "anim") { t += it.d + itemLen("anim", it); end = t; } else end = Math.max(end, it.d + itemLen(kind, it)); } return end; }
  function setVal(el) {
    const ds = el.dataset || {};
    if (!draft) return false;
    if (ds.fxF) {
      const [i, field] = ds.fxF.split(":"); const it = draft.items[Number(i)]; if (!it) return false;
      const isNum = !["clip", "file", "path", "prop", "where", "k", "model", "move", "id", "hand", "fx", "fxWhere", "snd"].includes(field) && !(field === "v" && (it.k === "msg" || it.k === "anim"));
      it[field] = isNum ? Number(el.value) || 0 : el.value;
      if (field === "k" && kind === "combo") it.id = "";
      else if (field === "k") it.v = el.value === "msg" ? "" : el.value === "anim" ? "" : el.value === "hp" ? 10 : 2;
      if (field === "move") it.amt = (MOVES.find((m) => m[0] === el.value) || MOVES[0])[2];
      if (kind === "anim" && !it[field] && ["prop", "fx", "snd"].includes(field)) delete it[field];
      touch(); return field === "k" || field === "clip" || ["file", "path", "prop", "id", "move", "where", "hand", "fx", "fxWhere", "snd"].includes(field);
    }
    if (ds.fxA) {   // v1.3.0 ของที่ติดกับของโผล่
      const [i, j, field] = ds.fxA.split(":"); const it = draft.items[Number(i)]; const a = it && (it.att || [])[Number(j)]; if (!a) return false;
      if (field === "pos") { const p = APOS.find((x) => x[0] === el.value); if (p) Object.assign(a, { fo: p[2], fr: 0, fu: p[3] }); }
      else a[field] = ["file", "path"].includes(field) ? el.value : Number(el.value) || 0;
      touch(); return ["file", "path", "pos"].includes(field);
    }
    if (ds.fxS) { const k = ds.fxS; draft[k] = ["range", "chance"].includes(k) ? Number(el.value) || 0 : el.value; if (k === "name" && kind === "anim") draft.auto = false; dirty = true; return k === "guard"; }
    return false;
  }
  function onInput(e) {
    const el = e.target;
    if (el.id === "fxl-q") { const k = el.dataset.fxlK; libQ[k] = el.value; const r = document.getElementById("fxl-res"); if (r) r.innerHTML = libResults(k); return true; }
    if (el.id === "fx-pq" && pick) { pick.q = el.value; const r = document.getElementById("fx-pres"); const list = models[pick.src]; const qq = norm(pick.q).trim().split(/\s+/).filter(Boolean); if (r) r.innerHTML = pickResults(list, (list || []).filter((e) => qq.every((w) => norm(e.n).includes(w) || norm(e.p).includes(w))), (draft && draft.items[pick.i] || {}).model); return true; }
    if (el.id === "fx-ppath" && pick) { pick.path = el.value; return true; }
    if (el.id === "fx-q") { q = el.value; const pos = el.selectionStart; A.render(); const n = document.getElementById("fx-q"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch { /* ไม่เป็นไร */ } } return true; }
    if (el.tagName !== "SELECT" && setVal(el)) return true;
    return !!(el.dataset && (el.dataset.fxF || el.dataset.fxS || el.dataset.fxA));
  }
  function onChange(e) {
    const el = e.target;
    if (!(el.dataset && (el.dataset.fxF || el.dataset.fxS || el.dataset.fxA))) return false;
    setVal(el);
    // v2.1.0 ชุดรวม: เลือก (หรือกด ↑ ↓ ในรายการ) = ลองส่วนนั้นทันที ไม่หดเมนู
    const live = el.dataset.live && /^fx-combo-/.test(el.dataset.live) && kind === "combo";
    const a = document.activeElement; if (a && a.blur && a.tagName === "SELECT") a.blur();
    A.render();
    if (live) { const [i] = el.dataset.fxF.split(":"); if (draft && draft.items[Number(i)] && draft.items[Number(i)].id) comboTry(i, true); }
    return true;
  }
  function onEvent(name, data) {
    if (name === "fx.saved" && data) { sel[data.kind] = data.id; draft = null; dirty = false; A.render(); }
  }


  // ---------------- v1.1.0 📚 คลัง › 🔊 เสียง · ✨ เอฟเฟกต์ (ค้นของที่ใช้จัดชุด) ----------------
  const LIB_MAX = 300;   // แสดงสูงสุดต่อครั้ง (เอฟเฟกต์ของเกมมีเยอะ) ค้นเพื่อแคบลง
  const libQ = { snd: "", fx: "" }, libCat = { fx: "" };
  const norm = (t) => String(t || "").toLowerCase();
  function libPage(k) {
    const x = X(); if (!x) return `<div class="box muted">ยังไม่มีข้อมูลจาก Portkey_Effects</div>`;
    const all = libAll(k);
    const cats = [...new Set(all.map((e) => e.cat || ""))].filter(Boolean).sort();
    const cat = k === "fx" ? libCat.fx : "";
    const head = k === "snd"
      ? `<h3>🔊 เสียง (${all.length})</h3><div class="muted">เสียงที่เลือกใส่ชุดเสียงได้ใน 🎬 จัดชุดเอฟเฟกต์ › 🔊 เสียง · กด 🔊 เพื่อฟังในเมนู · ใส่ไฟล์ mp3 ของเราเองได้ที่โฟลเดอร์ Portkey_Effects/ui/sounds/</div>`
      : `<h3>✨ เอฟเฟกต์ของเกม (${all.length})</h3><div class="muted">เอฟเฟกต์ที่เลือกใส่ชุดเอฟเฟกต์ได้ใน 🎬 จัดชุดเอฟเฟกต์ › ✨ เอฟเฟกต์ · ค้นด้วยชื่อหรือที่อยู่ไฟล์</div>${x.fxOn ? "" : `<div class="fp-warn">เกมยังไม่บอกรายการเอฟเฟกต์ (Fx) · ลองใหม่หลังเซิร์ฟเปิดเสร็จ</div>`}`;
    const pills = k === "fx" && cats.length ? `<div class="row fxl-cats"><button class="pill ${!cat ? "on" : ""}" data-fxl-cat="">ทั้งหมด</button>${cats.map((c) => `<button class="pill ${c === cat ? "on" : ""}" data-fxl-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : "";
    return `<div class="box">${head}</div>
      <div class="box"><input id="fxl-q" data-fxl-k="${k}" class="fx-search" placeholder="🔍 ค้นชื่อ${k === "snd" ? "เสียง" : "เอฟเฟกต์"}" value="${esc(libQ[k])}" autocomplete="off">
        ${pills}
        <div id="fxl-res">${libResults(k, all, cat)}</div></div>`;
  }
  const libAll = (k) => { const x = X(); if (!x) return []; return k === "snd" ? x.sounds.map((s) => ({ name: s.name, path: s.file, cat: s.starter ? "เสียงเริ่มต้น" : "📁 ไฟล์ของเรา" })) : (x.fx || []); };
  function libResults(k, all, cat) {
    all = all || libAll(k); cat = cat === undefined ? (k === "fx" ? libCat.fx : "") : cat;
    const qq = norm(libQ[k]).trim();
    const hit = all.filter((e) => (!cat || e.cat === cat) && (!qq || norm(e.name).includes(qq) || norm(e.path).includes(qq)));
    const rows = hit.slice(0, LIB_MAX).map((e) => `<div class="fxl-row"><div class="fxl-name"><b>${esc(e.name)}</b><small>${esc(e.path)}${k === "snd" && e.cat ? ` · ${esc(e.cat)}` : ""}</small></div>${k === "snd" ? `<button class="btn alt mini" data-fxl-hear="${esc(e.path)}" title="ฟังในเมนู">🔊</button>` : ""}</div>`).join("");
    return `<div class="muted">พบ ${hit.length}${hit.length > LIB_MAX ? ` · แสดง ${LIB_MAX} อันแรก พิมพ์ค้นเพื่อแคบลง` : ""}</div>
        <div class="fxl-list">${rows || `<div class="muted" style="padding:10px">${all.length ? "ไม่เจอที่ค้น" : "ยังไม่มีรายการ"}</div>`}</div>`;
  }
  function libClick(d) {
    if (d.fxlCat !== undefined) { libCat.fx = d.fxlCat; A.render(); return true; }
    if (d.fxlHear) { try { if (audio) audio.pause(); audio = new Audio(SOUND_BASE + d.fxlHear); audio.volume = 0.7; audio.play().catch(() => {}); } catch { /* ไม่เป็นไร */ } return true; }
    return false;
  }
  const root = (k) => () => `<div class="fp-root fx-root">${page(k)}</div>`;
  A.registerExt({
    id: "fxlib",
    // v2.0.0 🔊 คลังเสียง · ✨ คลังเอฟเฟกต์ อยู่ท้ายแท็บย่อยของหน้านี้ (เดิมอยู่ใน 📚 คลัง ของเมนู F6)
    tabs: [{ id: TAB, label: "🎬 จัดชุดเอฟเฟกต์", show: () => !!X() && P("fxLib"), subs: [
      ...Object.keys(KIND).map((k) => ({ id: k, label: KIND[k].t, show: () => !!X(), render: root(k) })),
      { id: "fxsnd", label: "📚 คลังเสียง", show: () => !!X(), render: () => `<div class="fxl-root">${libPage("snd")}</div>` },
      { id: "fxfx", label: "📚 คลังเอฟเฟกต์", show: () => !!X(), render: () => `<div class="fxl-root">${libPage("fx")}</div>` },
    ] }],
    logTypes: ["fxLib"],
    onClick, onInput, onChange, onEvent,
  });
})();
