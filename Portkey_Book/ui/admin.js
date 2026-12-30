// =====================================================================
// Portkey_Book v3.1.0: หน้าในเมนู Home (sixski-admin)
//   📜 ภารกิจ (bookQuest)           : คลังภารกิจ · สุ่มภารกิจ · บันทึกภารกิจ + รอยืนยัน
//   👩‍🏫 การเรียน (อาจารย์) (bookTeach): จำนวนบท · ภารกิจบทเรียน · ประทับตรา · ยกเลิก · แอดมิน "เข้าใช้เป็น"
//   📖 สมุดเวทมนตร์ (bookSet)        : แท็บในสมุด · กติกา · อาจารย์ประจำวิชา
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const PQ = "bookQuest", PT = "bookTeach", PS = "bookSet";
  const TH = { Gryffindor: "กริฟฟินดอร์", Hufflepuff: "ฮัฟเฟิลพัฟ", Ravenclaw: "เรเวนคลอ", Slytherin: "สลิธีริน" };
  const TIME = { always: "เปิดตลอด", daily: "รีเซ็ตทุกวัน", weekly: "รีเซ็ตทุกสัปดาห์", until: "มีวันหมดเขต" };
  const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const fmt = (t) => { const d = new Date(t); const p = (x) => String(x).padStart(2, "0"); return `${d.getDate()}/${d.getMonth() + 1} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const tag = (t, c) => `<span class="bk-tag ${c || ""}">${t}</span>`;
  const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(label)}</option>`;
  const dsel = (el) => (el && el.closest ? el.closest("[data-bk]") : null);

  // ---------------- เงื่อนไข / รางวัล (ใช้ร่วมกันทั้งหน้าภารกิจและหน้าอาจารย์) ----------------
  function condOf(X, k) { return (X.conds || []).find((c) => c.k === k) || { k, n: k, tgt: "none", unit: "ครั้ง", h: "" }; }
  function itemName(X, id) { const i = (X.items || []).concat(X.cats || []).find((x) => x.id === id); return i ? i.label : id; }
  function rwText(X, rw) {
    if (!rw || !rw.length) return "ไม่มีรางวัล";
    return rw.map((r) => r.t === "hp" ? `${r.n} แต้มบ้าน` : r.t === "dp" ? `${r.n} แต้มขยัน` : r.t === "sickle" ? `${r.n} ${X.money.sickle}` : r.t === "galleon" ? `${r.n} ${X.money.galleon}` : `${itemName(X, r.id)} ×${r.n}`).join(" + ");
  }
  /** ปุ่มเลือก 1 อย่าง: rows = [[ค่า, ชื่อ]] */
  const seg = (label, bk, cur, rows, hint) => `<div class="bk-row"><label>${label}</label><div class="bk-seg">${rows.map(([v, n]) => `<button class="${String(cur) === String(v) ? "on" : ""}" data-bk="${bk}" data-v="${v}">${n}</button>`).join("")}</div></div>${hint ? `<div class="bk-hint">${hint}</div>` : ""}`;
  const okSeg = (q, label, hint) => seg(label, "cok", q.cond.ok, [["auto", "✓ ผ่านเลย"], ["teacher", "✋ รออาจารย์อนุมัติ"]], hint);
  /** v1.7.0 ช่องของภารกิจวาดคาถา / ดวลเวท */
  function lessonFields(X, q) {
    const c = q.cond, s = X.chase || { easy: 9, normal: 6, hard: 4 };
    if (c.type === "duel") return `${seg("นับเมื่อ", "cwin", c.win ? 1 : 0, [[0, "ดวลจบ (แพ้ก็นับ)"], [1, "ต้องชนะ"]])}
      <div class="bk-row"><label>จำนวน</label><input type="number" min="1" max="50" data-bk="cn" data-keep="no" value="${c.n || 1}"><span class="bk-mu">ครั้ง</span></div>
      ${seg("เวที", "csize", c.size, [["long", "เวทียาว"], ["short", "เวทีสั้น"]])}
      ${okSeg(q, "ดวลครบแล้ว", "ตราประทับ อาจารย์กดให้เองเสมอ")}${X.duelWhy ? `<div class="bk-hint">⚠️ ${esc(X.duelWhy)}</div>` : ""}`;
    const L = X.skills || [], cur = L.find((x) => x.id === c.v);
    const grp = (k, n) => { const g = L.filter((x) => x.kind === k); return g.length ? `<optgroup label="${n}">${g.map((x) => opt(x.id, c.v, `${x.en}${x.th && x.th !== x.en ? ` · ${x.th}` : ""}${x.y1 ? " (ปี 1)" : ""}`)).join("")}</optgroup>` : ""; };
    return `<div class="bk-row"><label>คาถา / Talent</label>${cur && cur.img ? `<img class="bk-ski" src="${esc(cur.img)}" alt="">` : ""}<select data-bk="cv" style="flex:1;min-width:0">${opt("", c.v, "— เลือก —")}${cur || !c.v ? "" : opt(c.v, c.v, `${c.en || c.v} (วิชานี้ไม่ได้สอน)`)}${grp("spell", "คาถา")}${grp("talent", "Talent")}</select></div>
      ${L.length ? "" : `<div class="bk-hint">⚠️ ต้องเปิด Portkey_Skills 1.19.0 ขึ้นไปก่อน</div>`}
      ${seg("ความยาก", "clv", c.lv, [["easy", `ง่าย ${s.easy} วิ`], ["normal", `ปกติ ${s.normal} วิ`], ["hard", `ยาก ${s.hard} วิ`]], "จำนวนวินาทีที่ไฟแดงรอก่อนไล่ตาม ทุกคนเจอเท่ากัน")}
      ${okSeg(q, "วาดเสร็จแล้ว", "วาดผ่านแล้วยังไม่ได้คาถา จะได้เมื่อภารกิจผ่านและได้ตราบทนี้")}`;
  }
  /** จุดของภารกิจ: หลายที่ได้เฉพาะภารกิจเดี่ยวแบบไปถึงสถานที่ */
  const placesOf = (q) => (q.cond.places && q.cond.places.length ? q.cond.places : q.cond.place ? [q.cond.place] : []);
  function setPlaces(q, l) { q.cond.place = l[0] || null; if (l.length > 1) q.cond.places = l; else delete q.cond.places; if (q.cond.type === "place" && q.kind !== "team") q.cond.n = Math.max(1, l.length); }
  function putPlace(q, p) {
    const l = placesOf(q).slice(), many = q.cond.type === "place" && q.kind !== "team" && q.kind !== "party";
    if (many && l.length >= 10) return SX.toast("ใส่ได้ไม่เกิน 10 ที่", false);
    setPlaces(q, many ? l.concat(p) : [{ ...p, ...(!p.area && l[0] && !l[0].area ? { r: l[0].r, label: l[0].label } : {}) }]);
  }
  function condFields(X, q, team, lesson) {
    const c = condOf(X, q.cond.type);
    // วาดคาถา / ดวล ใช้ได้เฉพาะภารกิจบทเรียน
    const conds = (X.conds || []).filter((x) => (!x.lesson || lesson || x.k === q.cond.type) && !(q.kind === "party" && (X.notParty || []).includes(x.k)));
    const pickC = `<div class="bk-row"><label>เงื่อนไข</label><select data-bk="ctype">${conds.map((x) => opt(x.k, q.cond.type, x.n)).join("")}</select></div>`;
    if (c.lesson) return `${pickC}${lessonFields(X, q)}<div class="bk-hint">${esc(c.h)}</div>`;
    const items = X.items || [];
    let tgt = "";
    if (c.tgt === "item") tgt = `<div class="bk-row"><label>ไอเทม</label><select data-bk="cv">${q.cond.type === "give" ? (q.cond.v ? "" : opt("", "", "— เลือกไอเทม —")) : opt("", q.cond.v, "อะไรก็ได้")}${(X.cats || []).map((i) => opt(i.id, q.cond.v, i.label)).join("")}${items.map((i) => opt(i.id, q.cond.v, `${i.label} (${i.id})`)).join("")}</select></div>`;
    else if (c.tgt === "text") tgt = `<div class="bk-row"><label>ชื่อ</label><input data-bk="cv" data-keep="no" list="bk-dl" value="${esc(q.cond.v)}" placeholder="เว้นว่าง = อะไรก็ได้"><datalist id="bk-dl">${(c.opts || []).map((o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join("")}</datalist></div>`;
    else if (c.tgt === "subject") tgt = `<div class="bk-row"><label>วิชา</label><select data-bk="cv">${opt("", q.cond.v, "วิชาอะไรก็ได้")}${(X.subjects || []).map((s) => opt(s, q.cond.v, s)).join("")}</select></div>`;
    let place = "";
    if (c.tgt === "place") {
      const need = q.cond.type === "place", many = need && !team && q.kind !== "party", list = placesOf(q), AR = (X.areas || []).filter((a) => !list.some((p) => p.area === a.id));
      const row = (p, j) => { const a = p.area && (X.areas || []).find((x) => x.id === p.area); return p.area
        ? `<div class="bk-row"><label>${many && list.length > 1 ? `ที่ ${j + 1}` : ""}</label><b>${esc((a && a.name) || p.label || p.area)}</b><span class="bk-mu">${a ? "ตำแหน่งและระยะตามหน้า สถานที่" : "ที่นี้ไม่ได้ใช้ในหน้า สถานที่ แล้ว ใช้ตำแหน่งที่จำไว้"}</span><button class="bk-x" data-bk="plx" data-j="${j}" title="เอาออก">✕</button></div>`
        : `<div class="bk-row"><label>${many && list.length > 1 ? `ที่ ${j + 1}` : "ชื่อสถานที่"}</label><input data-bk="plabel" data-j="${j}" data-keep="no" value="${esc(p.label || "")}" placeholder="เช่น ห้องสมุด"><label class="bk-w">รัศมี</label><input type="number" min="1" max="500" data-bk="pr" data-j="${j}" data-keep="no" value="${p.r || 5}"><span class="bk-mu">เมตร · ${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}</span><button class="bk-x" data-bk="plx" data-j="${j}" title="เอาออก">✕</button></div>`; };
      const more = many && list.length;
      place = `<div class="bk-row"><label>${need ? "สถานที่" : "เฉพาะในพื้นที่"}</label>${AR.length ? `<select data-bk="parea">${opt("", "", more ? "＋ เพิ่มจากหน้า สถานที่" : "— เลือกจากหน้า สถานที่ —")}${AR.map((a) => opt(a.id, "", a.name)).join("")}</select>` : ""}<button class="btn sm" data-bk="here">${more ? "＋ เพิ่มจุดที่ฉันยืน" : "📍 ใช้จุดที่ฉันยืน"}</button>${list.length ? "" : `<span class="bk-mu">${need ? "ยังไม่ได้ตั้งจุด" : "ทุกที่"}</span>`}</div>
        ${list.map(row).join("")}${many && list.length > 1 ? `<div class="bk-hint">ต้องไปให้ครบทุกที่ ที่ไหนก่อนก็ได้</div>` : ""}`;
    }
    const showN = !(q.cond.type === "place" && !team);
    const nLabel = q.cond.type === "place" ? "จำนวนคนที่ไปถึง" : q.cond.type === "manual" ? (team ? "ยืนยันกี่ครั้ง" : "") : "จำนวน";
    const nRow = showN && nLabel ? `<div class="bk-row"><label>${nLabel}</label><input type="number" min="1" data-bk="cn" data-keep="no" value="${q.cond.n || 1}"><span class="bk-mu">${q.cond.type === "place" ? "คน" : esc(c.unit)}</span>${team && q.cond.type !== "manual" ? `<span class="bk-mu">· ทั้งบ้านช่วยกันนับรวม</span>` : ""}${q.kind === "party" ? `<span class="bk-mu">· ${["dine", "online"].includes(q.cond.type) ? "นับเฉพาะตอนอยู่ครบทุกคน" : "ทั้งปาร์ตี้ช่วยกันนับรวม"}</span>` : ""}</div>` : "";
    const seen = c.src && c.src !== "Portkey_Book" ? `<div class="bk-hint">${c.seen ? `✅ ได้รับสัญญาณจาก ${esc(c.src)} แล้ว` : `⚠️ ยังไม่เคยได้รับสัญญาณจาก ${esc(c.src)} (ต้องอัปเดตระบบนั้นให้ส่งสัญญาณมาก่อน)`}</div>` : "";
    return `${pickC}${tgt}${place}${nRow}<div class="bk-hint">${esc(c.h)}</div>${seen}`;
  }
  function rwRows(X, rw) {
    const items = X.items || [];
    return (rw.length ? rw.map((r, j) => `<div class="bk-rw"><select data-bk="rt" data-j="${j}">${opt("hp", r.t, "แต้มบ้าน")}${X.dpOk ? opt("dp", r.t, "แต้มขยัน") : ""}${opt("sickle", r.t, X.money.sickle)}${opt("galleon", r.t, X.money.galleon)}${opt("item", r.t, "ไอเทม")}</select>
      ${r.t === "item" ? `<select data-bk="ri" data-j="${j}">${items.map((i) => opt(i.id, r.id, i.label)).join("")}</select><span class="bk-mu">×</span>` : ""}<input type="number" min="1" data-bk="rn" data-j="${j}" data-keep="no" value="${r.n}"><button class="bk-x" data-bk="rx" data-j="${j}" title="ลบ">✕</button></div>`).join("")
      : `<p class="bk-mu" style="margin:4px 0">ไม่มีรางวัล</p>`) + `<button class="btn sm" data-bk="rwadd">＋ เพิ่มรางวัล</button>`;
  }
  /** จัดการช่องเงื่อนไข/รางวัลที่เปลี่ยน คืน true ถ้าต้องวาดใหม่ */
  function editQ(X, q, el, ev) {
    const k = el.dataset.bk, j = num(el.dataset.j, -1);
    if (k === "ctype") {
      q.cond = { type: el.value, v: "", n: 1, place: null };
      if (el.value === "draw") Object.assign(q.cond, { lv: "normal", ok: "auto" });
      if (el.value === "duel") Object.assign(q.cond, { win: false, size: "long", ok: "auto" });
      return true;
    }
    if (k === "cok") { q.cond.ok = el.dataset.v; return true; }
    if (k === "clv") { q.cond.lv = el.dataset.v; return true; }
    if (k === "csize") { q.cond.size = el.dataset.v; return true; }
    if (k === "cwin") { q.cond.win = el.dataset.v === "1"; return true; }
    if (k === "cv") { q.cond.v = el.value; if (q.cond.type === "draw") { const s = (X.skills || []).find((x) => x.id === el.value); q.cond.en = s ? s.en : ""; } return ev === "change"; }
    if (k === "cn") { q.cond.n = Math.max(1, num(el.value, 1)); return false; }
    if (k === "plabel" || k === "pr") { const p = placesOf(q)[j]; if (p) { if (k === "pr") p.r = Math.max(1, num(el.value, 5)); else p.label = el.value; } return false; }
    if (k === "plx") { setPlaces(q, placesOf(q).filter((_, i) => i !== j)); return true; }
    if (k === "parea") { const a = (X.areas || []).find((x) => x.id === el.value); if (a) putPlace(q, { area: a.id, x: a.x, y: a.y, z: a.z, r: a.r || 25, label: a.name, world: 0 }); return true; }
    if (k === "rwadd") { q.rw.push({ t: "hp", n: 10 }); return true; }
    if (k === "rx") { q.rw.splice(j, 1); return true; }
    if (k === "rt") { q.rw[j] = el.value === "item" ? { t: "item", id: (X.items[0] || {}).id || "", n: 1 } : { t: el.value, n: q.rw[j].n || 10 }; return true; }
    if (k === "ri") { q.rw[j].id = el.value; return false; }
    if (k === "rn") { q.rw[j].n = Math.max(1, num(el.value, 1)); return false; }
    return null;
  }
  const newQuest = (kind) => (kind === "party" ? { ...newQuest0(kind), cond: { type: "fish", v: "", n: 30, place: null }, time: "weekly", repeat: true, pool: true, pmin: 2, pmax: 4 } : newQuest0(kind));
  const newQuest0 = (kind) => ({ id: "", kind, name: "ภารกิจใหม่", desc: "", house: "", year: 1, cond: { type: "manual", v: "", n: 1, place: null }, rw: [{ t: "hp", n: 10 }], time: "always", end: "", repeat: false, pool: false, teamRw: "house", on: true });

  // =================================================================
  // 📜 ภารกิจ
  // =================================================================
  let QX = null, qp = "lib", qk = "solo", qsel = "", QD = null, lf = "", lq = "", qsearch = "";
  function qList() {
    const s = qsearch.trim().toLowerCase();
    return QX.quests.filter((q) => q.kind === qk && (!s || q.name.toLowerCase().includes(s))).sort((a, b) => (a.lesson ? 1 : 0) - (b.lesson ? 1 : 0) || String(a.name).localeCompare(String(b.name)));
  }
  function pickQ(id) { const q = QX.quests.find((x) => x.id === id); qsel = q ? q.id : ""; QD = q ? clone(q) : null; }
  function preview(q) {
    const team = q.kind === "team";
    const c = condOf(QX, q.cond.type);
    const what = q.cond.type === "manual" ? "รอแอดมิน/อาจารย์ยืนยัน" : q.cond.type === "place" ? `ไปถึง ${placesOf(q).map((p) => p.label || "จุดที่กำหนด").join(" ") || "จุดที่กำหนด"}` : q.cond.type === "draw" ? `วาด ${q.cond.en || "คาถา"} ให้ผ่าน` : q.cond.type === "duel" ? `${q.cond.win ? "ชนะดวลเวท" : "ดวลเวท"} ${q.cond.n || 1} ครั้ง` : `${c.n}${q.cond.v ? " " + (c.tgt === "item" ? itemName(QX, q.cond.v) : q.cond.v) : ""} ${q.cond.n} ${c.unit}`;
    if (team) { const t = (QX.teams[q.id] || {}); const any = Object.entries(t).map(([h, v]) => `${TH[h] || h} ${v.c}/${q.cond.n}${v.done ? " ✓" : ""}`).join(" · "); return `<b>${esc(q.name)}</b><br><small>${esc(what)} · รางวัล ${esc(rwText(QX, q.rw))}</small><div class="bk-bar"><span style="width:0"></span></div><small>${any || `0 / ${q.cond.n}`}</small>`; }
    return `○ <b>${esc(q.name)}</b> <small>${q.rw.length ? `(+${esc(rwText(QX, q.rw))})` : ""}</small><br><small>${esc(what)} · ${TIME[q.time]}${q.time === "until" && q.end ? " ถึง " + esc(q.end) : ""}${q.pool ? " · 🎲 สุ่ม" : ""}</small>`;
  }
  function libPage() {
    const list = qList();
    if (qsel && !QX.quests.some((x) => x.id === qsel)) { qsel = ""; QD = null; }
    const left = `<div class="bk-list"><div class="bk-tabs">${[["solo", "ภารกิจเดี่ยว"], ["team", "ร่วมของบ้าน"], ["party", "กลุ่ม"]].map(([k, n]) => `<button class="${qk === k ? "on" : ""}" data-bk="qk" data-v="${k}">${n}</button>`).join("")}</div>
      <input class="in bk-full" id="bk-qs" data-bk="qsearch" placeholder="🔍 ค้นหาภารกิจ" value="${esc(qsearch)}">
      <div class="bk-qs">${list.map((q) => `<div class="bk-q ${q.id === qsel ? "on" : ""} ${q.on === false ? "off" : ""}" data-bk="qpick" data-v="${esc(q.id)}"><b>${esc(q.name)}</b><small>${tag(esc(condOf(QX, q.cond.type).n), "o")}${tag(q.house ? TH[q.house] : "ทุกบ้าน")}${tag(esc(rwText(QX, q.rw)), q.rw.length ? "g" : "")}${q.pool ? tag("🎲") : ""}${q.lesson ? tag(`👩‍🏫 ${esc(q.by || "บทเรียน")}`) : ""}${q.time === "weekly" && q.wk ? tag(`ชุด ${q.wk}`) : ""}${q.wait ? tag(q.wait === "place" ? "📍 รอตั้งจุด" : "รอเลือกไอเทม", "x") : q.on === false ? tag("ปิดอยู่", "x") : ""}</small></div>`).join("") || `<p class="bk-mu" style="padding:6px">ยังไม่มีภารกิจ</p>`}</div>
      <button class="bk-add" data-bk="qnew">＋ สร้างภารกิจใหม่</button></div>`;
    return `<div class="bk-lib">${left}<div class="bk-ed">${QD ? editor(QD) : `<p class="bk-mu">เลือกภารกิจทางซ้าย หรือกด ＋ สร้างภารกิจใหม่</p>`}</div></div>`;
  }
  function editor(q) {
    const team = q.kind === "team", party = q.kind === "party";
    return `<h3>${q.id ? "" : "✨ "}${team ? "ภารกิจร่วมของบ้าน" : party ? "ภารกิจกลุ่ม" : q.lesson ? "ภารกิจบทเรียน (อาจารย์สร้าง)" : "ภารกิจเดี่ยว"}</h3>
    <div class="bk-sec"><div class="bk-t"><i>1</i>ข้อมูลภารกิจ<span style="flex:1"></span><span class="bk-mu" style="font-weight:400">เปิดใช้</span>${SX.sw(q.on !== false, 'data-bk="qon"')}</div>
      <div class="bk-row"><label>ชื่อภารกิจ</label><input class="in" style="flex:1" data-bk="qname" data-keep="no" value="${esc(q.name)}" maxlength="80"></div>
      <div class="bk-row"><label>คำอธิบาย</label><textarea class="in" style="flex:1" data-bk="qdesc" data-keep="no" placeholder="ไม่ใส่ก็ได้" maxlength="300">${esc(q.desc)}</textarea></div>
      ${q.lesson ? `<div class="bk-hint">ภารกิจนี้อาจารย์ ${esc(q.by || "")} สร้างไว้ใช้ในบทเรียน ไม่ขึ้นเป็นภารกิจบ้าน${condOf(QX, q.cond.type).lesson ? "" : " · ติ๊กออกถ้าอยากใช้เป็นภารกิจบ้านด้วย"}</div><div class="bk-row"><label>ภารกิจบทเรียน</label><label class="bk-w"><input type="checkbox" data-bk="qlesson" checked ${condOf(QX, q.cond.type).lesson ? "disabled" : ""}> ใช้เฉพาะในบทเรียน</label></div>` : party ? `
      <div class="bk-row"><label>ปาร์ตี้กี่คน</label><input type="number" min="2" max="20" data-bk="qpmin" data-keep="no" value="${q.pmin || 2}"><span class="bk-mu">ถึง</span><input type="number" min="2" max="20" data-bk="qpmax" data-keep="no" value="${q.pmax || 4}"><span class="bk-mu">คน</span></div>
      <div class="bk-hint">ต้องตั้งปาร์ตี้ก่อน (กด L) หัวหน้ากดเริ่มในสมุด · แต่ละคนต้องทำเองอย่างน้อย 10% ของเป้า · รับรางวัลได้คนละ 1 ครั้งต่อสัปดาห์</div>` : `
      <div class="bk-row"><label>บ้านที่เห็น</label><select data-bk="qhouse">${opt("", q.house, "ทุกบ้าน")}${QX.houses.map((h) => opt(h.id, q.house, h.th)).join("")}</select>${team ? "" : `<label class="bk-w">ชั้นปีขั้นต่ำ</label><select data-bk="qyear">${[1, 2, 3, 4, 5, 6, 7].map((y) => opt(y, q.year, y)).join("")}</select>`}</div>
      <div class="bk-hint">${team ? "ทุกบ้าน = แต่ละบ้านได้ภารกิจนี้แยกกัน แข่งกันว่าบ้านไหนทำครบก่อน" : "ผู้เล่นที่ยังไม่มีบ้านจะไม่เห็นภารกิจ"}</div>`}</div>
    <div class="bk-sec"><div class="bk-t"><i>2</i>ทำยังไงถึงสำเร็จ</div>${condFields(QX, q, team, !!q.lesson)}</div>
    <div class="bk-sec"><div class="bk-t"><i>3</i>รางวัล <span class="bk-mu" style="font-weight:400">(ไม่ใส่ก็ได้)</span></div>${rwRows(QX, q.rw)}
      ${team ? `<div class="bk-row" style="margin-top:8px"><label>แจกให้ใคร</label><div class="bk-seg"><button class="${q.teamRw === "house" ? "on" : ""}" data-bk="qtr" data-v="house">ทุกคนในบ้าน</button><button class="${q.teamRw === "helpers" ? "on" : ""}" data-bk="qtr" data-v="helpers">เฉพาะคนที่ช่วยทำ</button></div></div><div class="bk-hint">แต้มบ้านเข้าบ้านครั้งเดียว ส่วนเงินและไอเทมแจกตามที่เลือก (คนออฟไลน์ได้ตอนเข้าเกม)</div>` : ""}
      ${QX.hpOk ? "" : `<div class="bk-hint">⚠️ ยังไม่พบ hmp-houses: แต้มบ้านนับเป็นแต้มส่วนตัวในสมุดอย่างเดียว ยังไม่เข้าถ้วยบ้าน</div>`}</div>
    ${q.lesson ? "" : `<div class="bk-sec"><div class="bk-t"><i>4</i>เวลา</div>
      ${party ? `<div class="bk-hint">รีเซ็ตทุกสัปดาห์ พร้อมภารกิจร่วมของบ้าน</div>` : `<div class="bk-row"><label>รอบภารกิจ</label><div class="bk-seg">${Object.entries(TIME).map(([k, v]) => `<button class="${q.time === k ? "on" : ""}" data-bk="qtime" data-v="${k}">${v}</button>`).join("")}</div></div>`}
      ${q.time === "weekly" && !party && !team && !q.pool ? `<div class="bk-row"><label>สลับสัปดาห์</label><div class="bk-seg">${[[0, "ทุกสัปดาห์"], [1, "ชุด 1"], [2, "ชุด 2"]].map(([v, n]) => `<button class="${num(q.wk) === v ? "on" : ""}" data-bk="qwk" data-v="${v}">${n}</button>`).join("")}</div></div><div class="bk-hint">ชุด 1 กับชุด 2 ขึ้นสลับกันสัปดาห์เว้นสัปดาห์ · สัปดาห์นี้เป็นชุด ${QX.weekSet}</div>` : ""}
      ${q.time === "until" ? `<div class="bk-row"><label>หมดเขต</label><input type="date" class="in" data-bk="qend" data-keep="no" value="${esc(q.end)}"></div>` : ""}
      <div class="bk-row"><label>เข้ากองสุ่ม</label><label class="bk-w"><input type="checkbox" data-bk="qpool" ${q.pool ? "checked" : ""}> ให้ระบบสุ่มหยิบภารกิจนี้ได้</label></div><div class="bk-hint">ติ๊ก = ขึ้นเฉพาะรอบที่สุ่มได้ (${team || party ? "ประจำสัปดาห์" : "ประจำวัน"}) · ไม่ติ๊ก = เปิดตลอดตามรอบที่ตั้ง</div>
      ${team || party ? "" : `<div class="bk-row"><label>ทำซ้ำได้</label><label class="bk-w"><input type="checkbox" data-bk="qrep" ${q.repeat ? "checked" : ""}> ทำได้อีกเมื่อขึ้นรอบใหม่${q.time === "always" ? " (เปิดตลอด = ทำต่อได้ทันที)" : ""}</label></div>`}</div>`}
    <div class="bk-sec"><div class="bk-t">👁 ผู้เล่นจะเห็นในสมุดแบบนี้</div><div class="bk-pv">${preview(q)}</div></div>
    <div class="bk-foot">${q.id ? `<button class="btn d" data-bk="qdel">ลบภารกิจ</button>` : `<button class="btn" data-bk="qcancel">ยกเลิก</button>`}<button class="btn p" data-bk="qsave">บันทึก</button></div>`;
  }
  function rndPage() {
    const blk = (k, title) => {
      const r = QX.rnd[k], pool = QX.quests.filter((q) => q.kind === k && !q.lesson);
      const cur = r.cur.map((id) => (QX.quests.find((q) => q.id === id) || {}).name).filter(Boolean);
      return `<div class="bk-sec"><div class="bk-t">${title}</div>
      <div class="bk-row"><label>รีเซ็ตเมื่อ</label>${k === "party" ? `<span class="bk-mu">วัน${DAYS[r.day]} ${esc(r.at)} น. พร้อมภารกิจร่วมของบ้าน</span></div>` : `${k === "team" ? `<select data-bk="rday">${DAYS.map((d, i) => opt(i, r.day, `วัน${d}`)).join("")}</select>` : `<span class="bk-mu">ทุกวัน</span>`}<input type="time" class="in" data-bk="rat" data-k="${k}" data-keep="no" value="${esc(r.at)}"><span class="bk-mu">เวลาไทย</span></div>`}
      <div class="bk-row"><label>สุ่มกี่ภารกิจ</label><input type="number" min="0" max="20" data-bk="rn" data-k="${k}" data-keep="no" value="${r.n}"><span class="bk-mu">จากกองสุ่ม ${pool.filter((q) => q.pool).length} ภารกิจ</span></div>
      ${k === "solo" ? `<div class="bk-row"><label>แบบสุ่ม</label><div class="bk-seg"><button class="${r.same ? "on" : ""}" data-bk="rsame" data-v="1">ทุกคนได้ชุดเดียวกัน</button><button class="${r.same ? "" : "on"}" data-bk="rsame" data-v="0">แต่ละคนสุ่มแยกกัน</button></div></div>` : `<div class="bk-hint">${k === "party" ? "ทุกปาร์ตี้ได้ภารกิจชุดเดียวกัน" : "ภารกิจร่วม: ทุกบ้านได้ภารกิจเดียวกัน เพื่อแข่งกัน"}</div>`}
      <div class="bk-row"><label>ไม่ซ้ำรอบก่อน</label><label class="bk-w"><input type="checkbox" data-bk="rnorep" data-k="${k}" ${r.norep ? "checked" : ""}> ไม่หยิบภารกิจที่เพิ่งออกรอบที่แล้ว</label></div>
      <div class="bk-row"><label>รอบนี้ได้</label><div class="bk-pick">${k === "solo" && !r.same ? `<span>แต่ละคนสุ่มแยกกัน</span>` : cur.map((n) => `<span class="new">${esc(n)}</span>`).join("") || "<span>ยังไม่มีในกองสุ่ม</span>"}</div></div>
      <div class="bk-row"><label></label><button class="btn sm" data-bk="reroll" data-k="${k}">🎲 สุ่มใหม่ตอนนี้</button><span class="bk-mu">ปกติระบบสุ่มให้เองตอนรีเซ็ต ไม่ต้องกด</span></div>
      <div class="bk-t" style="margin-top:10px">รายการภารกิจ (ติ๊ก = เข้ากองสุ่ม)</div>
      ${pool.map((q) => `<label class="bk-pool"><input type="checkbox" data-bk="rpool" data-v="${esc(q.id)}" ${q.pool ? "checked" : ""}><b>${esc(q.name)}</b>${tag(esc(condOf(QX, q.cond.type).n), "o")}${tag(q.pool ? "🎲 สุ่มได้" : "ไม่สุ่ม เปิดตลอด", q.pool ? "g" : "")}</label>`).join("") || `<p class="bk-mu">ยังไม่มีภารกิจ</p>`}</div>`;
    };
    return `<h3>สุ่มภารกิจอัตโนมัติ</h3><p class="bk-mu" style="margin:0 0 10px">ใส่ภารกิจไว้ในกองครั้งเดียว ทุกครั้งที่รีเซ็ต ระบบหยิบมาให้เองตามจำนวนที่ตั้ง</p>${blk("solo", "☀️ ภารกิจเดี่ยวประจำวัน")}${blk("team", "🏰 ภารกิจร่วมของบ้านประจำสัปดาห์")}${QX.rnd.party ? blk("party", "👥 ภารกิจกลุ่มประจำสัปดาห์") : ""}`;
  }
  function logPage() {
    const P = QX.pend;
    return `${P.length ? `<div class="bk-sec"><div class="bk-t">⏳ รอยืนยัน (${P.length}) <span class="bk-mu" style="font-weight:400">· ไม่เก็บในบันทึก กดแล้วหายไป</span></div>${P.map((p) => `<div class="bk-pool">${p.sid ? tag("#" + p.sid) : tag("ออฟไลน์", "x")}<b>${esc(p.name)} · ${esc(p.q)}${p.kind === "team" ? " (ภารกิจร่วม)" : ""}${SX.sub ? SX.sub(p.sub) : ""}<br><small class="bk-mu">${fmt(p.t)} · ${esc(p.rw)}</small></b><button class="btn sm on" data-bk="ok" data-v="${esc(p.id)}">✓ ผ่าน</button><button class="btn sm d" data-bk="no" data-v="${esc(p.id)}">✕</button></div>`).join("")}</div>` : ""}
    <h3>บันทึกภารกิจ</h3>
    <div class="bk-row"><div class="bk-seg" style="flex:0 0 auto">${[["", "ทั้งหมด"], ["done", "สำเร็จ"], ["fail", "ไม่สำเร็จ"]].map(([k, n]) => `<button class="${lf === k ? "on" : ""}" data-bk="lf" data-v="${k}">${n}</button>`).join("")}</div><input class="in" style="flex:1" id="bk-lq" data-bk="lq" placeholder="🔍 ค้นด้วย #ID / ชื่อตัวละคร / ภารกิจ แล้วกด Enter" value="${esc(lq)}"></div>
    <table class="bk-tb"><tr><th>เวลา</th><th>ตัวละคร</th><th>ภารกิจ</th><th>สถานะ</th><th>รางวัล</th></tr>
    ${QX.log.map((l) => `<tr><td class="bk-mu">${fmt(l.t)}</td><td>${l.sid ? tag("#" + l.sid) : ""}${esc(l.name)}${SX.sub ? SX.sub(l.sub) : ""}<br><small class="bk-mu">${esc(TH[l.h] || "")}</small></td><td>${esc(l.q)}</td><td>${l.st === "done" ? tag("สำเร็จ", "g") : tag("ไม่สำเร็จ", "x")}${l.by ? `<br><small class="bk-mu">โดย ${esc(l.by)}</small>` : ""}</td><td>${esc(l.rw)}</td></tr>`).join("") || `<tr><td colspan="5" class="bk-mu">ยังไม่มีบันทึก</td></tr>`}</table>
    <div class="bk-hint" style="margin-left:0;margin-top:8px">บันทึกเฉพาะ สำเร็จ / ไม่สำเร็จ · เก็บย้อนหลัง 30 วัน (ทั้งหมด ${QX.logTotal} รายการ แสดงล่าสุด 300) · #ID คือเลขของคนที่ออนไลน์ตอนนี้ · กด ✓ ผ่าน แล้วรางวัลเข้าให้ผู้เล่นทันที</div>`;
  }
  function questRender() {
    if (!QX) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="bk"><div class="bk-pgs">${[["lib", "📚 คลังภารกิจ"], ["rnd", "🎲 สุ่มภารกิจ"], ["log", `📜 บันทึกภารกิจ${QX.pend.length ? ` <span class="bk-tag x">${QX.pend.length}</span>` : ""}`]].map(([k, n]) => `<button class="${qp === k ? "on" : ""}" data-bk="qp" data-v="${k}">${n}</button>`).join("")}</div>
      <div class="bk-body">${qp === "lib" ? libPage() : qp === "rnd" ? rndPage() : logPage()}</div></div>`;
  }
  const qAct = (t, d) => SX.act(PQ, t, d);
  function questClick(e) {
    const el = dsel(e.target); if (!el || !QX) return false;
    const k = el.dataset.bk, v = el.dataset.v;
    if (["qname", "qdesc", "cn", "plabel", "pr", "parea", "rn", "ri", "rt", "cv", "ctype", "qhouse", "qyear", "qend", "qpool", "qrep", "qlesson", "rnorep", "rpool", "rat", "qpmin", "qpmax", "lq", "qsearch", "rday"].includes(k)) return false;
    if (k === "qp") { qp = v; SX.renderAll(); return true; }
    if (k === "qk") { qk = v; qsel = ""; QD = null; SX.renderAll(); return true; }
    if (k === "qpick") { pickQ(v); SX.renderAll(); return true; }
    if (k === "qnew") { qsel = ""; QD = newQuest(qk); SX.renderAll(); return true; }
    if (k === "qcancel") { QD = null; SX.renderAll(); return true; }
    if (k === "qon" && QD) { QD.on = QD.on === false; SX.renderAll(); return true; }
    if (k === "qtime" && QD) { QD.time = v; SX.renderAll(); return true; }
    if (k === "qwk" && QD) { QD.wk = num(v); SX.renderAll(); return true; }
    if (k === "qtr" && QD) { QD.teamRw = v; SX.renderAll(); return true; }
    if (k === "here") { qAct("here", {}); return true; }
    if (k === "qsave" && QD) {
      if (!QD.name.trim()) return SX.toast("ใส่ชื่อภารกิจก่อน", false), true;
      qAct("save", QD); return true;
    }
    if (k === "qdel" && QD) { const q = QD; SX.askText("ลบภารกิจ", `ลบ "${q.name}" ? ความคืบหน้าของผู้เล่นในภารกิจนี้จะหายไป`, null, () => { qAct("del", { id: q.id }); QD = null; qsel = ""; }, { ok: "ลบ", danger: true }); return true; }
    if (k === "rsame") { qAct("rnd", { k: "solo", same: v === "1" }); return true; }
    if (k === "reroll") { qAct("reroll", { k: el.dataset.k }); return true; }
    if (k === "ok") { qAct("approve", { id: v }); return true; }
    if (k === "no") { qAct("reject", { id: v }); return true; }
    if (k === "lf") { lf = v; SX.get(PQ); return true; }
    if (QD) { const r = editQ(QX, QD, el, "click"); if (r !== null) { if (r) SX.renderAll(); return true; } }
    return false;
  }
  function questInput(e, ev) {
    const el = dsel(e.target); if (!el || !QX) return false;
    const k = el.dataset.bk;
    if (k === "qsearch") { qsearch = el.value; if (ev === "input") { const cp = el.selectionStart; SX.renderAll(); const n = document.getElementById("bk-qs"); if (n) { n.focus(); n.setSelectionRange(cp, cp); } } return true; }
    if (k === "lq") { lq = el.value; return true; }
    if (k === "rn" && el.dataset.k) { if (ev === "change") qAct("rnd", { k: el.dataset.k, n: num(el.value) }); return true; }
    if (k === "rat") { if (ev === "change") qAct("rnd", { k: el.dataset.k, at: el.value }); return true; }
    if (k === "rday") { qAct("rnd", { k: "team", day: num(el.value) }); return true; }
    if (k === "rnorep") { qAct("rnd", { k: el.dataset.k, norep: el.checked }); return true; }
    if (k === "rpool") { qAct("pool", { id: el.dataset.v, on: el.checked }); return true; }
    if (!QD) return false;
    if (k === "qname") { QD.name = el.value; return true; }
    if (k === "qdesc") { QD.desc = el.value; return true; }
    if (k === "qhouse") { QD.house = el.value; return true; }
    if (k === "qpmin" || k === "qpmax") { QD[k.slice(1)] = Math.min(20, Math.max(2, num(el.value, k === "qpmin" ? 2 : 4))); return true; }
    if (k === "qyear") { QD.year = num(el.value, 1); return true; }
    if (k === "qend") { QD.end = el.value; return true; }
    if (k === "qpool") { QD.pool = el.checked; SX.renderAll(); return true; }
    if (k === "qrep") { QD.repeat = el.checked; return true; }
    if (k === "qlesson") { QD.lesson = el.checked; SX.renderAll(); return true; }
    const r = editQ(QX, QD, el, ev);
    if (r === null) return false;
    if (r) SX.renderAll();
    return true;
  }
  SX.registerPage(PQ, {
    render: questRender,
    data(d) { if (!d) return false; QX = d; if (qsel) { const q = QX.quests.find((x) => x.id === qsel); if (!q) { qsel = ""; QD = null; } } return true; },
    opts: () => ({ lf, q: lq }),
    click: questClick,
    input: (e) => questInput(e, "input"),
    change: (e) => questInput(e, "change"),
    keydown(e) { const el = dsel(e.target); if (el && el.dataset.bk === "lq" && e.key === "Enter") { lq = el.value; SX.get(PQ); return true; } return false; },
    event(name, d) {
      if (name === "pos" && QD && d) { putPlace(QD, { x: d.x, y: d.y, z: d.z, world: d.world || 0, r: 5, label: "" }); SX.renderAll(); }
      if (name === "saved" && d && d.id) { qsel = d.id; setTimeout(() => { if (QX) { pickQ(d.id); SX.renderAll(); } }, 300); }
    },
  });

  // =================================================================
  // 👩‍🏫 การเรียน (อาจารย์)
  // =================================================================
  let TX = null, tAs = "", tSub = "", tCh = 1, tAll = false, tQ = "", tNew = false, tNQ = null, tLib = "";
  const picked = new Set();
  const tOpts = () => ({ as: tAs, sub: tSub, ch: tCh, all: tAll, q: tQ });
  const tAct = (t, d) => SX.act(PT, t, { as: tAs, sub: TX ? TX.sub : tSub, ch: TX ? TX.ch : tCh, ...d });
  const dots = (n, cur, pd, tot) => `<span class="bk-st">${Array.from({ length: tot }, (_, i) => `<i class="${i < n ? (pd.includes(i + 1) ? "pd" : "on") : ""} ${i === cur - 1 ? "cur" : ""}"></i>`).join("")}</span>`;
  // v1.7.0 คาบที่เปิดจากภารกิจ: ฝึกวาดคาถา / ดวลเวท
  let dA = "", dB = "";
  const here = (S, X, q) => S && S.qid === q.id && S.sub === X.sub && S.ch === X.ch;
  /** ปุ่มเปิด / ปิดคาบของภารกิจนี้ */
  function clsBtn(X, q) {
    if (q.cond.type === "draw") return here(X.draw, X, q) ? `<button class="btn sm d" data-bk="drawEnd">■ ปิดการฝึก</button>` : `<button class="btn sm p" data-bk="drawStart" data-v="${esc(q.id)}" ${X.draw ? "disabled" : ""}>🪄 เริ่มฝึก</button>`;
    if (q.cond.type === "duel") return here(X.duel, X, q) ? `<button class="btn sm d" data-bk="duelEnd">■ จบคาบ</button>` : `<button class="btn sm p" data-bk="duelOpen" data-v="${esc(q.id)}" ${X.duel || X.duelWhy ? "disabled" : ""}>⚔️ เปิดคาบดวล</button>`;
    return "";
  }
  function clsPanel(X, q) {
    if (q.cond.type === "draw") return here(X.draw, X, q) ? `<div class="bk-sec bk-live"><div class="bk-t">🪄 กำลังฝึกวาด ${esc(X.draw.en)} · ส่งแล้ว ${X.draw.n} คน</div><div class="bk-hint" style="margin-left:0">ใครเดินเข้าห้องมาจะได้เอง · ไม่ผ่านกดลองใหม่ได้จนกว่าจะปิด</div></div>` : "";
    if (q.cond.type !== "duel") return "";
    const D = X.duel;
    if (!here(D, X, q)) return D ? `<div class="bk-hint" style="margin-left:0">มีคาบดวลของ ${esc(D.by)} เปิดอยู่ (เวทีมีอันเดียว)</div>` : X.duelWhy ? `<div class="bk-hint" style="margin-left:0">⚠️ ${esc(X.duelWhy)}</div>` : "";
    const free = D.can && !D.m && !D.roll, ok = D.stu.filter((s) => s.ok);
    if (!ok.some((s) => s.key === dA)) dA = ""; if (!ok.some((s) => s.key === dB)) dB = "";
    const sel = (bk, cur) => `<select data-bk="${bk}" style="flex:1;min-width:0" ${free ? "" : "disabled"}>${opt("", cur, "— เลือกนักเรียน —")}${D.stu.map((s) => `<option value="${esc(s.key)}" ${s.key === cur ? "selected" : ""} ${s.ok ? "" : "disabled"}>${esc(s.name)} (${esc(s.txt)})</option>`).join("")}</select>`;
    const now = D.roll ? `<div class="bk-pool"><b>🎲 กำลังสุ่มคู่… ดูไฟแดงบนหัวนักเรียน</b>` : D.m ? `<div class="bk-pool"><b>${esc(D.m.a)} VS ${esc(D.m.b)}<br><small class="bk-mu">${D.m.round ? `ยกที่ ${D.m.round} · ` : ""}${esc(D.m.txt)}</small></b><span class="bk-chip on">${D.m.sa} : ${D.m.sb}</span>` : "";
    return `<div class="bk-sec bk-live"><div class="bk-t">⚔️ คาบดวลเปิดอยู่</div><div class="bk-hint" style="margin-left:0">เลือกนักเรียน 2 คน หรือให้ระบบสุ่ม · คนที่ยังไม่ได้ดวลถูกสุ่มก่อน</div>
      <div class="bk-row">${sel("dA", dA)}<b>VS</b>${sel("dB", dB)}<button class="btn p" data-bk="duelPair" ${free && dA && dB && dA !== dB ? "" : "disabled"}>⚔ เริ่มคู่นี้</button><button class="btn" data-bk="duelRandom" ${free && ok.length > 1 ? "" : "disabled"}>🎲 สุ่มคู่</button></div>
      ${now ? `${now}${D.can ? `<button class="btn sm d" data-bk="duelStop">หยุด${D.roll ? "สุ่ม" : "คู่นี้"}</button>` : ""}</div>` : ""}
      ${D.res.map((r) => `<div class="bk-pool"><b>${esc(r.w)} ชนะ ${esc(r.l)}</b><span class="bk-chip on">${esc(r.s)}</span></div>`).join("")}</div>`;
  }
  /** สถานะภารกิจวาด / ดวลของนักเรียน 1 คน + ปุ่มอนุมัติ */
  function clsChip(s, q) {
    const ic = `${q.t === "draw" ? "🪄" : "⚔️"}${s.qs.length > 1 ? ` ${s.qs.indexOf(q) + 1}` : ""}`, d = `data-key="${esc(s.key)}" data-v="${esc(q.id)}"`;
    if (q.done) return `<span class="bk-chip on">${ic} ผ่านแล้ว ✓</span>`;
    if (q.wait) return `<span class="bk-chip w">${ic} รอตรวจ</span><button class="btn sm p" data-bk="clsOk" ${d}>✓ อนุมัติ</button><button class="btn sm d" data-bk="clsRedo" ${d}>${q.t === "draw" ? "วาดใหม่" : "ดวลใหม่"}</button>`;
    return `<span class="bk-chip">${ic} ${esc(q.live || (q.t === "draw" ? "ยังไม่ได้วาด" : q.g > 1 ? `${q.c}/${q.g} ครั้ง` : "ยังไม่ได้ดวล"))}</span>`;
  }
  function teachRender() {
    if (!TX) return `<div class="empty">กำลังโหลด…</div>`;
    const X = TX;
    if (!X.subs.length) return `<div class="bk"><div class="bk-body"><div class="empty">ยังไม่มีวิชาที่คุณสอน<br><span class="bk-mu">ให้แอดมินตั้งวิชาให้ที่หน้า 📖 สมุดเวทมนตร์ › อาจารย์ประจำวิชา</span></div></div></div>`;
    const lab = (s) => ({ got: "✓ มีตราแล้ว", prev: `ยังไม่ได้ตราบท ${X.ch - 1}`, full: `ค้างภารกิจครบ ${X.limit} บท`, ok: "ประทับได้", nohouse: "ยังไม่มีบ้าน", noreg: "ยังไม่ลงทะเบียนวิชานี้" }[s]);
    for (const k of [...picked]) if (!X.list.some((s) => s.key === k && s.st === "ok")) picked.delete(k);
    const asBar = X.admin ? `<div class="bk-row" style="margin-top:0"><span class="bk-mu">เข้าใช้เป็น</span><select data-bk="tas"><option value="" ${!X.as ? "selected" : ""}>— ตัวฉันเอง —</option>${opt("*", X.as, "แอดมิน: ทุกวิชา")}${X.teachers.map((t) => opt(t.key, X.as, `ดูแทน ${t.name}`)).join("")}</select><span class="bk-mu">สอน ${esc(X.subs.join(", "))}</span></div>
      ${X.as && X.as !== "*" ? `<div class="bk-as">👁 กำลังดูในมุมมองของ <b>${esc(X.label)}</b> · ทุกอย่างที่กดจะบันทึกว่า "${esc(X.me)} (แทน ${esc(X.label)})"</div>` : ""}` : `<div class="bk-row" style="margin-top:0"><span class="bk-mu">อาจารย์ ${esc(X.label)} · สอน ${esc(X.subs.join(", "))}</span></div>`;
    const lq = X.lessons;
    const form = tNew ? (() => { const q = tNQ; return `<div class="bk-row"><label>ใช้จากคลัง</label><select data-bk="tlib">${opt("", tLib, "— สร้างใหม่ —")}${X.lib.filter((x) => !lq.some((l) => l.id === x.id)).map((x) => opt(x.id, tLib, `${x.name}${x.lesson ? ` (👩‍🏫 ${x.by})` : ""}`)).join("")}</select></div><div class="bk-hint">คลังเดียวกับภารกิจบ้าน เลือกแล้วกดมอบภารกิจได้เลย หรือสร้างใหม่ก็เก็บลงคลังให้ด้วย</div>
      ${tLib ? "" : `<div class="bk-row"><label>ชื่อภารกิจ</label><input class="in" style="flex:1" data-bk="nqname" data-keep="no" value="${esc(q.name)}" placeholder="เช่น ส่งรายงานคาถา" maxlength="80"></div>${condFields(X, q, false, true)}
      <div class="bk-row"><label>รางวัล</label><label class="bk-w"><input type="checkbox" data-bk="nqrw" ${q.rwOn ? "checked" : ""}> ให้รางวัล</label></div>${q.rwOn ? rwRows(X, q.rw) + (X.caps ? `<div class="bk-hint">อาจารย์ให้ได้ไม่เกิน ${X.caps.hp} แต้มบ้าน · ${X.caps.sickle} ${esc(X.money.sickle)} · ${X.caps.galleon} ${esc(X.money.galleon)} · ไอเทมละ ${X.caps.item} ชิ้น (เกินจะถูกตัดเหลือเท่านี้)</div>` : "") : `<div class="bk-hint">ไม่มีรางวัล นักเรียนได้แค่ผ่านภารกิจของบทนี้</div>`}`}
      <div class="bk-foot"><button class="btn" data-bk="nqcancel">ยกเลิก</button><button class="btn p" data-bk="nqadd">มอบภารกิจ</button></div>`; })()
      : `${lq.length ? "" : `<p class="bk-mu" style="margin:4px 0">ไม่มีภารกิจ ประทับตราแล้วผ่านบทนี้เลย</p>`}<button class="bk-add" data-bk="lqnew">＋ ${lq.length ? `เพิ่มภารกิจที่ ${lq.length + 1}` : "มอบภารกิจ"} <span class="bk-mu">(ใส่ได้หลายภารกิจต่อบท)</span></button>`;
    const rows = X.list.map((s) => {
      // ภารกิจวาด / ดวลทำได้ก่อนได้ตรา จึงขึ้นเสมอ · ภารกิจอื่นขึ้นตอนได้ตราแล้วและยังค้าง
      const lab1 = `${lab(s.st)}${s.st === "ok" && s.pend.length ? ` · ค้าง ${s.pend.length} บท` : ""}`, mine = ["noreg", "nohouse", "prev"].includes(s.st) && !s.qs.some((q) => q.wait) ? "" : s.qs.filter((q) => q.t).map((q) => clsChip(s, q)).join("");
      const chips = s.st !== "prev" && s.stamps >= X.ch && s.qs.some((q) => !q.t && !q.done) ? s.qs.map((q, j) => q.t ? "" : q.done ? `<span class="bk-chip on">${j + 1} ✓</span>` : q.manual ? `<button class="bk-chip" data-bk="pass" data-key="${esc(s.key)}" data-v="${esc(q.id)}" title="กดให้ผ่าน">${j + 1} ○</button>` : `<span class="bk-chip" title="ระบบนับเอง ${q.c}/${q.g}">${j + 1} ⏳</span>`).join("") : "";
      return `<div class="bk-stu ${(s.st === "got" || s.st === "prev") && !s.qs.some((q) => q.wait) ? "got" : ""}"><input type="checkbox" data-bk="tpick" data-v="${esc(s.key)}" ${picked.has(s.key) ? "checked" : ""} ${s.st !== "ok" ? "disabled" : ""}>${s.sid ? tag("#" + s.sid) : tag("ออฟไลน์", "x")}<span class="bk-nm"><b>${esc(s.name)}</b> <small class="bk-mu">${esc(TH[s.house] || "")}</small>${SX.sub ? SX.sub(s.sub) : ""}</span>${dots(s.stamps, X.ch, s.pend, X.chapters)}<span class="bk-lb" style="${s.st === "full" ? "color:#ff9a9a" : ""}">${mine}${chips || (mine && s.st === "ok" && s.qs.some((q) => q.t && !q.done) ? "" : `<span>${lab1}</span>`)}</span></div>`;
    }).join("");
    return `<div class="bk"><div class="bk-body">${asBar}
      <div class="bk-sec"><div class="bk-row" style="margin:0"><label class="bk-w">วิชา</label><select data-bk="tsub">${X.subs.map((s) => opt(s, X.sub, s)).join("")}</select>
        <label class="bk-w" style="margin-left:10px">วิชานี้มี</label><input type="number" data-bk="tnch" data-keep="no" min="${X.minCh}" max="30" value="${X.chapters}" style="width:60px"><span class="bk-mu">บท</span>
        <label class="bk-w" style="margin-left:10px">บทที่</label><select data-bk="tch">${Array.from({ length: X.chapters }, (_, i) => opt(i + 1, X.ch, i + 1)).join("")}</select></div>
        <div class="bk-hint" style="margin-left:0">ลดจำนวนบทต่ำกว่า ${X.minCh} ไม่ได้ (มีนักเรียนได้ตราถึงบท ${X.minCh} แล้ว)</div></div>
      <div class="bk-sec"><div class="bk-t">📋 ภารกิจของบทนี้</div>
        ${lq.map((q, j) => `<div class="bk-pool">${tag(j + 1)}<b>${esc(q.name)}<br><small class="bk-mu">${esc(q.ctext)}</small></b>${q.lesson ? "" : tag("📚 จากคลัง")}${tag(esc(condOf(X, q.cond.type).n), "o")}${tag(esc(rwText(X, q.rw)), q.rw.length ? "g" : "")}${clsBtn(X, q)}<button class="btn sm d" data-bk="lqdel" data-v="${esc(q.id)}">ลบ</button></div>${clsPanel(X, q)}`).join("")}
        ${X.draw && !lq.some((q) => here(X.draw, X, q)) ? `<div class="bk-hint" style="margin-left:0">🪄 คุณเปิดฝึก ${esc(X.draw.en)} อยู่ที่ ${esc(X.draw.sub)} บท ${X.draw.ch} <button class="btn sm d" data-bk="drawEnd">■ ปิดการฝึก</button></div>` : ""}
        ${lq.length ? `<div class="bk-hint" style="margin-left:0">ภารกิจยังไม่เสร็จก็เข้าเรียนบทต่อไปได้ แต่ค้างได้ไม่เกิน ${X.limit} บท · บทจะนับว่า "ผ่าน" (ได้หน่วยกิต) เมื่อได้ตราและทำภารกิจครบ</div>` : ""}${form}</div>
      <div class="bk-sec"><div class="bk-row" style="margin-top:0"><div class="bk-seg" style="flex:0 0 auto"><button class="${tAll ? "" : "on"}" data-bk="tall" data-v="0">📍 ในห้องเรียน</button><button class="${tAll ? "on" : ""}" data-bk="tall" data-v="1">ทั้งหมด</button></div>
        <input class="in" style="flex:1;min-width:150px" id="bk-tq" data-bk="tq" placeholder="🔍 ค้นด้วย #ID หรือชื่อ แล้วกด Enter" value="${esc(tQ)}"><button class="btn sm" data-bk="tpickall">เลือกทุกคนที่ประทับได้</button></div>
        <div class="bk-hint" style="margin:0 0 6px">ในห้องเรียน = ยืนห่างคุณไม่เกิน ${X.classRadius} เมตร · ตราสีจาง = ได้ตราแล้วแต่ภารกิจบทนั้นยังค้าง</div>
        ${rows || `<p class="bk-mu">${tQ ? "ไม่พบนักเรียน" : tAll ? "ยังไม่มีนักเรียน" : "ยังไม่มีนักเรียนในห้องเรียน (กด ทั้งหมด เพื่อดูทุกคน)"}</p>`}</div>
      <div class="bk-foot" style="justify-content:space-between;align-items:center"><span class="bk-mu">เลือกแล้ว ${picked.size} คน</span><button class="btn p" data-bk="tgo" ${picked.size ? "" : "disabled"}>🖋 ประทับตรา ${esc(X.sub)} บทที่ ${X.ch}</button></div>
      ${X.hist.length ? `<div class="bk-sec" style="margin-top:10px"><div class="bk-t">ล่าสุด</div>${X.hist.map((h) => `<div class="bk-pool"><b class="bk-mu">${fmt(h.t)} · ${esc(h.sub)} บท ${h.ch} → ${h.n} คน · ${esc(h.by)}</b><button class="btn sm d" data-bk="undo" data-v="${esc(h.id)}">↺ ยกเลิก</button></div>`).join("")}</div>` : ""}
    </div></div>`;
  }
  function teachClick(e) {
    const el = dsel(e.target); if (!el || !TX) return false;
    const k = el.dataset.bk, v = el.dataset.v;
    if (["tas", "tsub", "tch", "tnch", "tq", "tpick", "tlib", "nqname", "nqrw", "ctype", "cv", "cn", "plabel", "pr", "parea", "rt", "ri", "rn", "dA", "dB"].includes(k)) return false;
    if (["drawStart", "duelOpen"].includes(k)) { tAct(k, { id: v }); return true; }
    if (["drawEnd", "duelEnd", "duelStop", "duelRandom"].includes(k)) { tAct(k, {}); return true; }
    if (k === "duelPair") { tAct(k, { x: dA, y: dB }); return true; }
    if (k === "clsOk" || k === "clsRedo") { tAct(k === "clsOk" ? "ok" : "redo", { key: el.dataset.key, id: v }); return true; }
    if (k === "tall") { tAll = v === "1"; tQ = ""; picked.clear(); SX.get(PT); return true; }
    if (k === "tpickall") { for (const s of TX.list) if (s.st === "ok") picked.add(s.key); SX.renderAll(); return true; }
    if (k === "tgo") { if (!picked.size) return true; tAct("stamp", { keys: [...picked] }); picked.clear(); return true; }
    if (k === "undo") { SX.askText("ยกเลิกตราประทับ", "ยกเลิกตรารายการนี้? ความคืบหน้าภารกิจของบทนั้นจะหายไป (รางวัลที่ได้ไปแล้วไม่ถูกดึงคืน)", null, () => tAct("undo", { id: v }), { ok: "ยกเลิกตรา", danger: true }); return true; }
    if (k === "pass") { tAct("pass", { key: el.dataset.key, id: v }); return true; }
    if (k === "lqdel") { tAct("lessonDel", { id: v }); return true; }
    if (k === "lqnew") { tNew = true; tLib = ""; tNQ = { ...newQuest("solo"), name: "", rw: [{ t: "hp", n: 5 }], rwOn: true }; SX.renderAll(); return true; }
    if (k === "nqcancel") { tNew = false; SX.renderAll(); return true; }
    if (k === "nqadd") {
      if (tLib) { tAct("lessonAdd", { lib: tLib }); tNew = false; return true; }
      if (!tNQ.name.trim()) return SX.toast("ใส่ชื่อภารกิจก่อน", false), true;
      if (tNQ.cond.type === "draw" && !tNQ.cond.v) return SX.toast("เลือกคาถาหรือ Talent ที่จะให้วาดก่อน", false), true;
      tAct("lessonAdd", { quest: { name: tNQ.name, cond: tNQ.cond, rw: tNQ.rwOn ? tNQ.rw : [] } }); tNew = false; return true;
    }
    if (k === "here") { SX.act(PT, "here", {}); return true; }
    if (tNew && tNQ) { const r = editQ(TX, tNQ, el, "click"); if (r !== null) { if (r) SX.renderAll(); return true; } }
    return false;
  }
  function teachInput(e, ev) {
    const el = dsel(e.target); if (!el || !TX) return false;
    const k = el.dataset.bk;
    if (k === "tas") { tAs = el.value; picked.clear(); tNew = false; SX.get(PT); return true; }
    if (k === "tsub") { tSub = el.value; tCh = 1; picked.clear(); tNew = false; SX.get(PT); return true; }
    if (k === "tch") { tCh = num(el.value, 1); picked.clear(); tNew = false; SX.get(PT); return true; }
    if (k === "tnch") { if (ev === "change") tAct("chapters", { n: num(el.value, 10) }); return true; }
    if (k === "tq") { tQ = el.value; return true; }
    if (k === "dA" || k === "dB") { if (k === "dA") dA = el.value; else dB = el.value; SX.renderAll(); return true; }
    if (k === "tpick") { if (el.checked) picked.add(el.dataset.v); else picked.delete(el.dataset.v); SX.renderAll(); return true; }
    if (k === "tlib") { tLib = el.value; SX.renderAll(); return true; }
    if (!tNQ) return false;
    if (k === "nqname") { tNQ.name = el.value; return true; }
    if (k === "nqrw") { tNQ.rwOn = el.checked; SX.renderAll(); return true; }
    const r = editQ(TX, tNQ, el, ev);
    if (r === null) return false;
    if (r) SX.renderAll();
    return true;
  }
  SX.registerPage(PT, {
    render: teachRender,
    data(d) { if (!d) return false; TX = d; tSub = d.sub; tCh = d.ch; tAs = d.as || ""; return true; },
    opts: tOpts,
    click: teachClick,
    input: (e) => teachInput(e, "input"),
    change: (e) => teachInput(e, "change"),
    keydown(e) { const el = dsel(e.target); if (el && el.dataset.bk === "tq" && e.key === "Enter") { tQ = el.value; SX.get(PT); return true; } return false; },
    event(name, d) { if (name === "pos" && tNQ && d) { putPlace(tNQ, { x: d.x, y: d.y, z: d.z, world: d.world || 0, r: 5, label: "" }); SX.renderAll(); } },
  });

  // =================================================================
  // 📖 สมุดเวทมนตร์ (ตั้งค่า)
  // =================================================================
  let SXD = null, TABS = null, dirty = false, subDraft = null;
  function setRender() {
    if (!SXD) return `<div class="empty">กำลังโหลด…</div>`;
    const X = SXD;
    if (!TABS) TABS = clone(X.tabs);
    const onN = TABS.filter((t) => t.on).length;
    const READY = { info: 1, study: 1, hq: 1, dil: 1, notes: 1 };
    const tabsHtml = TABS.map((t, i) => `<div class="bk-tbr ${t.on ? "" : "off"}"><span class="bk-mu">${i + 1}</span><input class="in" data-bk="tn" data-i="${i}" data-keep="no" value="${esc(t.n)}" maxlength="24"><select data-bk="tt" data-i="${i}">${Object.entries(X.types).map(([k, v]) => opt(k, t.t, v)).join("")}</select><select data-bk="tw" data-i="${i}">${Object.entries(X.who).map(([k, v]) => opt(k, t.who, v)).join("")}</select>
      <span style="display:flex;gap:4px;align-items:center">${SX.sw(t.on, `data-bk="ton" data-i="${i}"`)}<button class="btn sm" data-bk="tup" data-i="${i}" ${i ? "" : "disabled"}>▲</button>${t.on ? "" : `<button class="btn sm d" data-bk="tdel" data-i="${i}" title="ลบแท็บ">✕</button>`}</span></div>${READY[t.t] ? "" : `<div class="bk-hint" style="margin:-2px 0 6px 30px;color:var(--tf2c75c, #f2c75c)">หน้า "${esc(X.types[t.t])}" ยังไม่มีโค้ด เปิดแท็บได้ แต่ข้างในจะเป็นหน้าว่าง "เร็วๆ นี้"</div>`}`).join("");
    const subs = X.subjects;
    const teachers = X.teachers.map((t) => `<div class="bk-sec bk-tc"><div class="bk-t">${t.online ? tag("#" + t.sid) : tag("ออฟไลน์", "x")}<span>${esc(t.name)}${SX.sub ? SX.sub(t.sub) : ""}</span><span style="flex:1"></span><button class="btn sm d" data-bk="tcdel" data-v="${esc(t.key)}">เอาออก</button></div>
      <div class="bk-subs">${subs.map((s) => `<label><input type="checkbox" data-bk="tcsub" data-v="${esc(t.key)}" data-s="${esc(s)}" ${t.subjects.includes(s) ? "checked" : ""}> ${esc(s)}</label>`).join("")}</div></div>`).join("") || `<p class="bk-mu">ยังไม่มีอาจารย์ประจำวิชา</p>`;
    const cands = X.cands.filter((c) => !X.teachers.some((t) => t.key === c.key));
    if (!subDraft) subDraft = subs.join("\n");
    return `<div class="bk"><div class="bk-body">
      <h3>แท็บในสมุดเวทมนตร์</h3><p class="bk-mu" style="margin:0 0 10px">บันทึกแล้วมีผลกับสมุดของทุกคนทันที · เปิดได้สูงสุด ${X.max} แท็บ (ตอนนี้เปิด ${onN})</p>
      <div class="bk-tbr bk-th"><span></span><small class="bk-mu">ชื่อแท็บ</small><small class="bk-mu">หน้า</small><small class="bk-mu">ใครเห็น</small><small class="bk-mu">เปิด / เรียง</small></div>${tabsHtml}
      <button class="bk-add" data-bk="tadd" ${TABS.length >= X.max ? "disabled" : ""}>＋ เพิ่มแท็บ ${TABS.length >= X.max ? `(ครบ ${X.max} แล้ว)` : ""}</button>
      <div class="bk-foot">${dirty ? `<span class="bk-mu" style="margin-right:auto">ยังไม่ได้บันทึก</span><button class="btn" data-bk="treset">ยกเลิก</button>` : ""}<button class="btn p" data-bk="tsave">บันทึกแท็บ</button></div>
      <div class="bk-hint" style="margin-left:0">ปิดแท็บแล้วข้อมูลข้างในไม่หาย เปิดกลับมาก็เหมือนเดิม · แท็บที่ปิดอยู่จะมีปุ่ม ✕ ไว้ลบ</div>

      <div class="bk-sec" style="margin-top:12px"><div class="bk-t">📖 กติกาการเรียน</div><div class="bk-hint" style="margin:0 0 6px">จำนวนบทของแต่ละวิชา อาจารย์ประจำวิชาตั้งเองในหน้าอาจารย์</div>
        <div class="bk-row"><label class="bk-wl">ดองภารกิจได้ไม่เกิน</label><input type="number" min="0" max="10" id="bk-lim" value="${X.limit}"><span class="bk-mu">บท</span></div>
        <div class="bk-row"><label class="bk-wl">ระยะ "ในห้องเรียน"</label><input type="number" min="3" max="100" id="bk-cr" value="${X.classRadius}"><span class="bk-mu">เมตร จากอาจารย์</span></div>
        <div class="bk-row"><label class="bk-wl">เพดานรางวัลที่อาจารย์ให้ได้</label><input type="number" min="0" id="bk-chp" value="${X.caps.hp}"><span class="bk-mu">แต้มบ้าน</span><input type="number" min="0" id="bk-cs" value="${X.caps.sickle}"><span class="bk-mu">${esc(X.money.sickle)}</span><input type="number" min="0" id="bk-cg" value="${X.caps.galleon}"><span class="bk-mu">${esc(X.money.galleon)}</span><input type="number" min="0" id="bk-ci" value="${X.caps.item}"><span class="bk-mu">ไอเทม/ชิ้น</span></div>
        ${X.dil ? `<div class="bk-row"><label class="bk-wl">แต้มบ้านจากภารกิจเดี่ยว</label><span class="bk-mu">ไม่เกินวันละ</span><input type="number" min="0" id="bk-dcap" value="${X.dil.cap}"><span class="bk-mu">ต่อบ้าน (0 = ไม่จำกัด)</span></div>
        <div class="bk-row"><label class="bk-wl">แต้มขยันจากการเข้าเรียน</label><span class="bk-mu">คาบละ</span><input type="number" min="0" id="bk-dcls" value="${X.dil.cls}"><span class="bk-mu">ไม่เกินสัปดาห์ละ</span><input type="number" min="0" max="50" id="bk-dmax" value="${X.dil.clsMax}"><span class="bk-mu">คาบ</span></div>
        <div class="bk-row"><label class="bk-wl">นักเรียนดีเด่น ขั้นต่ำ</label><input type="number" min="0" id="bk-dmin" value="${X.dil.min}"><span class="bk-mu">แต้มขยันต่อเดือน (บ้านละ 1 คน)</span></div>
        <div class="bk-row"><label class="bk-wl">ประกาศนักเรียนดีเด่น</label><span class="bk-mu">แสดงบนบอร์ด HOGWARTS</span><input type="number" min="1" max="31" id="bk-ddays" value="${X.dil.days}"><span class="bk-mu">วัน (1-31)</span></div>` : ""}
        <div class="bk-row"><label class="bk-wl">เขตเวลา (รีเซ็ตภารกิจ)</label><input type="number" min="-12" max="14" step="0.5" id="bk-tz" value="${X.tz}"><span class="bk-mu">ชั่วโมงจาก UTC (ไทย = 7)</span></div>
        <div class="bk-row"><label class="bk-wl">ขนาดสมุด</label><input type="number" min="50" max="100" step="5" id="bk-lsz" value="${(X.look || {}).size ?? 100}"><span class="bk-mu">% (100 = ใหญ่สุดที่จอรับได้)</span></div>
        <div class="bk-row"><label class="bk-wl">เสียงพลิกหน้า</label><input type="number" min="0" max="100" step="5" id="bk-lsf" value="${(X.look || {}).sfx ?? 60}"><span class="bk-mu">% (0 = ปิดเสียง)</span></div>
        <div class="bk-foot"><button class="btn p" data-bk="rsave">บันทึกกติกา</button></div></div>

      <div class="bk-sec"><div class="bk-t">👩‍🏫 อาจารย์ประจำวิชา</div><div class="bk-hint" style="margin:0 0 6px">อาจารย์ต้องมียศที่ติ๊กสิทธิ์ "อาจารย์" (หน้า ยศ &amp; สิทธิ์ › สมุดเวทมนตร์) และตั้งวิชาที่สอนที่นี่ · อาจารย์เห็นแค่หน้าของตัวเอง</div>
        <div class="bk-row"><label class="bk-wl">เพิ่มอาจารย์ด้วย #ID</label><input class="in" id="bk-tid" placeholder="เช่น 12"><button class="btn sm p" data-bk="tcadd">＋ เพิ่ม</button>${cands.map((c) => `<button class="btn sm" data-bk="tcquick" data-v="${c.sid}">#${c.sid} ${esc(c.name)}${c.sub ? ` · ${esc(c.sub)}` : ""}</button>`).join("")}</div>
        ${teachers}</div>

      ${clsBox(X)}
      <div class="bk-sec"><div class="bk-t">📚 รายวิชา</div>${X.fromSchool ? `<div class="bk-hint" style="margin:0">รายวิชามาจากระบบลงทะเบียนเรียน: ${esc(subs.join(", "))}</div>` : `<div class="bk-hint" style="margin:0 0 6px">ใช้ตอนยังไม่มีระบบลงทะเบียนเรียน · บรรทัดละ 1 วิชา</div><textarea class="in" id="bk-subs" data-bk="subs" data-keep="no" style="height:120px">${esc(subDraft)}</textarea><div class="bk-foot"><button class="btn p" data-bk="ssave">บันทึกรายวิชา</button></div>`}</div>
    </div></div>`;
  }
  const sAct = (t, d) => SX.act(PS, t, d);
  // คาบเรียน: ภารกิจวาดคาถา / ดวลเวทในหน้าอาจารย์
  let clsOpen = false;
  function clsBox(X) {
    const c = X.cls; if (!c) return "";
    const row = (x) => `<div class="bk-row"><label class="bk-wl">${x.dark ? "☠️ " : ""}${esc(x.en)}</label><select data-bk="csub" data-v="${esc(x.id)}">${(X.subjects.includes(x.sub) ? "" : opt("", "", `${x.sub} (ไม่มีวิชานี้)`)) + X.subjects.map((s) => opt(s, x.sub, s)).join("")}</select><span class="bk-mu">${esc(x.th)}</span></div>`;
    const part = (k, t) => `<div class="bk-t" style="margin-top:8px">${t}</div>${c.items.filter((x) => x.kind === k).map(row).join("")}`;
    return `<div class="bk-sec"><div class="bk-t">🎓 คาบเรียน (วาดคาถา / ดวลเวท)</div><div class="bk-hint" style="margin:0 0 6px">อาจารย์มอบภารกิจและเปิดคาบที่หน้า การเรียน (อาจารย์) · แต้มบ้านมาจากรางวัลของภารกิจ${c.ready ? "" : " · ⚠️ ต้องมี Portkey_Skills 1.19.0 ขึ้นไป"}</div>
        <div class="bk-row"><label class="bk-wl">วาดคาถา: ไฟแดงไล่หลังจาก</label>${[["easy", "ง่าย"], ["normal", "ปกติ"], ["hard", "ยาก"]].map(([k, n]) => `<span class="bk-mu">${n}</span><input type="number" min="1" max="30" id="bk-ch-${k}" value="${c.chase[k]}">`).join("")}<span class="bk-mu">วินาที</span><button class="btn sm p" data-bk="chsave">บันทึก</button></div>
        <div class="bk-row"><label class="bk-wl">ดวลเวท: สุ่มคู่นาน</label><input type="number" min="0" max="30" id="bk-roll" value="${c.roll}"><span class="bk-mu">วินาที (0 = ได้คู่ทันที)</span><button class="btn sm p" data-bk="cdsave">บันทึก</button></div>
        <div class="bk-row"><label class="bk-wl">เสียงตอนสุ่มคู่</label><input type="text" maxlength="80" id="bk-shop" value="${esc(c.snd.hop)}"></div>
        <div class="bk-row"><label class="bk-wl">เสียงตอนได้คู่</label><input type="text" maxlength="80" id="bk-spick" value="${esc(c.snd.pick)}"></div>
        <div class="bk-row"><label class="bk-wl">เสียงเวทีขึ้น / เก็บ</label><input type="text" maxlength="80" id="bk-stab" value="${esc(c.snd.table)}"><span class="bk-mu">ตัดจบที่</span><input type="number" min="1" max="60" id="bk-ssec" value="${c.snd.sec}"><span class="bk-mu">วินาที</span></div>
        <div class="bk-row"><label class="bk-wl">เสียงชนะ</label><input type="text" maxlength="80" id="bk-swin" value="${esc(c.snd.win)}"></div>
        <div class="bk-row"><label class="bk-wl">เสียงแพ้</label><input type="text" maxlength="80" id="bk-slose" value="${esc(c.snd.lose)}"><button class="btn sm p" data-bk="csnd">บันทึกเสียง</button><span class="bk-mu">เว้นว่าง = ปิดเสียง</span></div>
        <div class="bk-row"><label class="bk-wl">สอนคำสาปต้องห้าม / Dark Arts</label>${SX.sw(c.dark, `data-bk="cdark"`)}<span class="bk-mu">ปิด = ไม่ขึ้นให้อาจารย์เลือก</span></div>
        <button class="btn sm" data-bk="copen">${clsOpen ? "▲ ซ่อน" : "▼ เลือกว่าคาถาไหนอยู่วิชาไหน"} (${c.items.length})</button>${clsOpen ? part("spell", "คาถา") + part("talent", "Talent") : ""}</div>`;
  }
  const val = (id) => { const e = document.getElementById(id); return e ? e.value : ""; };
  function setClick(e) {
    const el = dsel(e.target); if (!el || !SXD) return false;
    const k = el.dataset.bk, i = num(el.dataset.i, -1);
    if (["tn", "tt", "tw", "tcsub", "subs", "csub"].includes(k)) return false;
    if (k === "copen") { clsOpen = !clsOpen; SX.renderAll(); return true; }
    if (k === "cdark") { sAct("cls", { dark: !SXD.cls.dark }); return true; }
    if (k === "csnd") { sAct("cls", { snd: { table: val("bk-stab"), sec: num(val("bk-ssec"), 4), win: val("bk-swin"), lose: val("bk-slose"), hop: val("bk-shop"), pick: val("bk-spick") } }); return true; }
    if (k === "cdsave") { sAct("cls", { roll: num(val("bk-roll"), 10) }); return true; }
    if (k === "chsave") { sAct("cls", { chase: { easy: num(val("bk-ch-easy"), 9), normal: num(val("bk-ch-normal"), 6), hard: num(val("bk-ch-hard"), 4) } }); return true; }
    if (k === "ton") { const t = TABS[i]; if (!t.on && TABS.filter((x) => x.on).length >= SXD.max) return SX.toast(`เปิดได้สูงสุด ${SXD.max} แท็บ`, false), true; t.on = !t.on; dirty = true; SX.renderAll(); return true; }
    if (k === "tup" && i > 0) { [TABS[i - 1], TABS[i]] = [TABS[i], TABS[i - 1]]; dirty = true; SX.renderAll(); return true; }
    if (k === "tdel") { TABS.splice(i, 1); dirty = true; SX.renderAll(); return true; }
    if (k === "tadd") { if (TABS.length < SXD.max) { TABS.push({ n: "แท็บใหม่", t: "notes", on: false, who: "all" }); dirty = true; SX.renderAll(); } return true; }
    if (k === "treset") { TABS = null; dirty = false; SX.renderAll(); return true; }
    if (k === "tsave") { sAct("tabs", { tabs: TABS }); dirty = false; return true; }
    if (k === "rsave") { sAct("rules", { limit: num(val("bk-lim"), 2), classRadius: num(val("bk-cr"), 15), tz: num(val("bk-tz"), 7), look: { size: num(val("bk-lsz"), 100), sfx: num(val("bk-lsf"), 60) }, caps: { hp: num(val("bk-chp")), sickle: num(val("bk-cs")), galleon: num(val("bk-cg")), item: num(val("bk-ci")) }, dil: SXD.dil ? { cap: num(val("bk-dcap"), 200), cls: num(val("bk-dcls"), 40), clsMax: num(val("bk-dmax"), 3), min: num(val("bk-dmin"), 600), days: num(val("bk-ddays"), 30) } : undefined }); return true; }
    if (k === "tcadd") { const v = val("bk-tid").replace(/^#/, "").trim(); if (!v) return SX.toast("ใส่ #ID ของผู้เล่นที่ออนไลน์", false), true; sAct("teacher", { sid: v }); return true; }
    if (k === "tcquick") { sAct("teacher", { sid: el.dataset.v }); return true; }
    if (k === "tcdel") { const t = SXD.teachers.find((x) => x.key === el.dataset.v); SX.askText("เอาอาจารย์ออก", `เอา ${t ? t.name : ""} ออกจากอาจารย์ประจำวิชา? (ตราที่ประทับไปแล้วยังอยู่)`, null, () => sAct("teacherDel", { key: el.dataset.v }), { ok: "เอาออก", danger: true }); return true; }
    if (k === "ssave") { sAct("subjects", { list: String(subDraft || "").split("\n") }); return true; }
    return false;
  }
  function setInput(e) {
    const el = dsel(e.target); if (!el || !SXD) return false;
    const k = el.dataset.bk, i = num(el.dataset.i, -1);
    if (k === "tn") { TABS[i].n = el.value; dirty = true; return true; }
    if (k === "tt") { TABS[i].t = el.value; dirty = true; SX.renderAll(); return true; }
    if (k === "tw") { TABS[i].who = el.value; dirty = true; return true; }
    if (k === "subs") { subDraft = el.value; return true; }
    if (k === "csub") { if (el.value) sAct("cls", { id: el.dataset.v, sub: el.value }); return true; }
    if (k === "tcsub") {
      const t = SXD.teachers.find((x) => x.key === el.dataset.v); if (!t) return true;
      const s = new Set(t.subjects); if (el.checked) s.add(el.dataset.s); else s.delete(el.dataset.s);
      sAct("teacher", { key: t.key, subjects: [...s] }); return true;
    }
    return false;
  }
  SX.registerPage(PS, {
    render: setRender,
    data(d) { if (!d) return false; SXD = d; if (!dirty) TABS = null; subDraft = null; return true; },
    click: setClick,
    input: (e) => (e.target && e.target.dataset && ["tcsub", "csub"].includes(e.target.dataset.bk) ? false : setInput(e)),
    change: setInput,
  });
})();
