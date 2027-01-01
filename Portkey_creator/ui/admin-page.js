// Portkey_creator: หน้า "หน้าสร้างตัวละคร" ในเมนูแอดมิน sixski-admin (โหลดเข้าหน้าเมนูผ่าน registerPage)
(function () {
  "use strict";
  const ID = "pkcreator";
  if (!window.SX) { console.error("[Portkey_creator] sixski-admin page API (window.SX) not found"); return; }
  const SX = window.SX;
  const esc = SX.esc;
  let D = null;
  const GROUP_TH = { preset: ["I", "แบบสำเร็จรูป"], face: ["II", "ใบหน้า + สีผิว"], cheek: ["II", "สีแก้ม"], glasses: ["II", "แว่นตา"], hairStyle: ["III", "ทรงผม + สีผม"], beard: ["III", "หนวด + สีหนวด"], freckles: ["IV", "กระ"], moles: ["IV", "ไฝ"], scars: ["IV", "แผลเป็น"], mark: ["IV", "ปาน / ลวดลาย"], eyes: ["V", "ตาและคิ้ว"], voice: ["VI", "เสียง"], other: ["VI", "หมวดอื่น ๆ ที่เกมมี"] };
  const HOUSE_TH = { gryffindor: "🦁 Gryffindor", hufflepuff: "🦡 Hufflepuff", ravenclaw: "🦅 Ravenclaw", slytherin: "🐍 Slytherin" };
  const CAM_TH = { near: "ใกล้ (หน้า)", mid: "กลาง (ครึ่งตัว)", far: "ไกล (ทั้งตัว)" };
  const sw = (on, attrs, dis) => `<button class="sw${on ? " on" : ""}" ${attrs} ${dis ? "disabled" : ""}></button>`;
  const pad = (n) => String(n).padStart(2, "0");
  function tg(key, label, hint, dis) {
    return `<div class="pkc-row"><div class="l">${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ""}</div>${sw(D.s[key], `data-pkc-toggle="${key}"`, dis || !D.canSet)}</div>`;
  }
  function render() {
    if (!D) return `<div class="empty">กำลังโหลด…</div>`;
    const s = D.s, dis = !D.canSet;
    const spot = s.spot ? `<b>${esc(s.spot.name || "จุดที่ตั้งไว้")}</b> <span class="mu">x ${s.spot.x} · y ${s.spot.y} · z ${s.spot.z} · หัน ${s.spot.yaw}°</span>` : `<span style="color:var(--tff9a8d, #ff9a8d)">ยังไม่ได้ตั้ง (ผู้เล่นจะแต่งตรงที่ยืนอยู่)</span>`;
    let h = "";
    h += `<div class="pkc-card"><div class="pkc-h">⚙️ ทั่วไป <span class="mu">v${esc(D.version)} · แต่งอยู่ตอนนี้ ${D.open} คน · แต่งแล้ว ${D.done} ตัวละคร</span></div>${tg("enabled", "เปิดหน้าของเราให้ตัวละครใหม่", "หลังสร้างตัวละครใน Foundations แล้วเกิดในโลกครั้งแรก")}${tg("letter", "จดหมายตอบรับเข้าโรงเรียนก่อนสร้างตัวละคร", "ขึ้นเฉพาะตัวละครใหม่ · ผู้เล่นกด ✕ หรือ Esc แล้วไปหน้าสร้างตัวละคร")}</div>`;
    const fm = D.form;
    if (fm) h += `<div class="pkc-card"><div class="pkc-h">🪄 แปลงร่าง (ตัวคุณเอง) <span class="mu">ตอนนี้: ${fm.busy ? "กำลังเปลี่ยน…" : fm.on ? "แปลงร่างอยู่" : "ร่างจริง"}</span></div>
      <div class="pkc-row"><div class="l">สลับเป็นตัวละคร${esc(fm.to)}<small>${fm.ok ? "ครั้งแรกเปิดหน้าแต่งตัวให้ปรับหน้า ผม ผิว ส่วนสูง · ครั้งต่อไปแปลงเป็นร่างที่จำไว้เลย · ตัวจริงไม่ถูกแก้ · ออกเกมแล้วเข้าใหม่ = ร่างจริง" : "ตัวละครยังไม่โหลด หรือต้องอัปเดต ArcaneMP"}</small></div></div>
      <div class="pkc-btns">${fm.on ? `<button class="btn p" data-pkc="formOff" ${fm.busy ? "disabled" : ""}>↩ กลับร่างเดิม</button>` : `<button class="btn p" data-pkc="formOn" ${fm.busy || !fm.ok ? "disabled" : ""}>🪄 แปลงร่าง</button>`}${fm.has ? `<button class="btn" data-pkc="formEdit" ${fm.busy || !fm.ok ? "disabled" : ""}>✏️ แต่งร่างแปลง</button>` : ""}</div></div>`;
    const f = D.foundations || {};
    const warn = (ok, text) => (ok ? "" : `<small style="color:var(--tff9a8d, #ff9a8d)">${esc(text)}</small>`);
    h += `<div class="pkc-card"><div class="pkc-h">🚪 ตอนเข้าเกม</div>
      <div class="pkc-row"><div class="l">ข้ามหน้าเลือกตัวละครของ Foundations<small>มีตัวละคร = เข้าตัวล่าสุดเลย · ยังไม่มี = เปิดหน้าของเราให้สร้าง · พิมพ์ /characters เพื่อสลับตัว</small>${warn(!D.s.login || f.selectorOff, 'ยังไม่ทำงาน: ต้องตั้ง "autoOpenOnJoin": false ใน data\\hmp-characters.json แล้ว restart hmp-characters')}</div>${sw(D.s.login, 'data-pkc-toggle="login"', dis)}</div>
      <div class="pkc-row"><div class="l">ข้ามหน้าเลือกจุดเกิด<small>ตั้งใน data\\hmp-spawn.json ("showSelector": false)</small>${warn(f.spawnSelectorOff, "ยังไม่ได้ตั้ง: ผู้เล่นจะยังเห็นหน้า Where will your story continue?")}</div><b style="font-size:12px">${f.spawnSelectorOff ? "✅" : "❌"}</b></div>
      <div class="pkc-row"><div class="l">หมดสติแล้วฟื้นที่ห้องนั่งเล่นบ้านตัวเอง<small>เข้าเซิร์ฟ = เกิดตรงที่ออกเกมครั้งล่าสุด · ยังไม่มีบ้าน / ยังไม่ตั้งห้อง = ฟื้นที่จุดเกิดคนที่ยังไม่มีบ้าน (ไม่ได้ตั้ง = แบบเดิมของเกม) · ห้องต้องอยู่ใน Overland</small></div>${sw(D.s.houseSpawn, 'data-pkc-toggle="houseSpawn"', dis)}</div>
      ${(D.rooms || []).map((r) => `<div class="pkc-row"><div class="l">${esc(HOUSE_TH[r.house] || r.house)}<small>${r.spot ? `x ${r.spot.x} · y ${r.spot.y} · z ${r.spot.z}${r.spot.areaId ? ` · ${esc(r.spot.areaId)}` : ""}` : "ยังไม่ได้ตั้ง"}</small></div><button class="btn sm p" data-pkc-room="${r.house}" ${dis ? "disabled" : ""}>📍 ตั้งตรงที่ยืน</button><button class="btn sm" data-pkc-roomgo="${r.house}" ${dis || !r.spot ? "disabled" : ""}>🏃</button></div>`).join("")}</div>`;
    const PT = { join: ["จุดเข้าเซิร์ฟ", "ทุกคนโผล่ตรงนี้ตอนเข้าเซิร์ฟ แทนหอนอนของบ้าน · ต้องอยู่ใน Overland"], newChar: ["จุดเกิดตัวละครใหม่", "เช่น สถานีรถไฟ · กดบันทึกตัวละครใหม่แล้วไปเกิดที่นี่ครั้งแรก · ไม่ตั้ง = อยู่ที่จุดสร้างตัวละคร"], noHouse: ["จุดเกิดคนที่ยังไม่มีบ้าน", "ตัวละครที่ยังไม่ได้คัดบ้าน หมดสติแล้วฟื้นที่นี่ · ไม่ตั้ง = แบบเดิมของเกม"] };
    const J = D.join || {};
    h += `<div class="pkc-card"><div class="pkc-h">🧭 จุดเกิด <span class="mu">เกมรับจุดเข้าเซิร์ฟ ${J.ok ? "✅" : `❌ ${esc(J.why || "")}`}</span></div>
      ${(D.points || []).map((r) => { const t = PT[r.key] || [r.key, ""]; return `<div class="pkc-row"><div class="l">${esc(t[0])}<small>${r.spot ? `x ${r.spot.x} · y ${r.spot.y} · z ${r.spot.z} · หัน ${r.spot.yaw}°${r.spot.areaId ? ` · ${esc(r.spot.areaId)}` : ""}` : "ยังไม่ได้ตั้ง"} · ${esc(t[1])}</small></div><button class="btn sm p" data-pkc-pt="${r.key}" ${dis ? "disabled" : ""}>📍 ตั้งตรงที่ยืน</button><button class="btn sm" data-pkc-ptgo="${r.key}" ${dis || !r.spot ? "disabled" : ""}>🏃</button><button class="btn sm d" data-pkc-ptdel="${r.key}" ${dis || !r.spot ? "disabled" : ""}>✕</button></div>`; }).join("")}</div>`;
    h += `<div class="pkc-card"><div class="pkc-h">📍 จุดสร้างตัวละคร</div><div class="pkc-row"><div class="l">${spot}</div></div>
      <div class="pkc-btns"><button class="btn p" data-pkc="spotHere" ${dis ? "disabled" : ""}>📍 ตั้งตรงที่ยืนอยู่</button><button class="btn" data-pkc="spotGo" ${dis || !s.spot ? "disabled" : ""}>🏃 วาร์ปไปดู</button></div>
      <div class="pkc-row"><div class="l">มุมกล้อง</div><div class="pkc-pills">${D.cameras.map((c) => `<button class="btn sm${s.camera === c ? " on" : ""}" data-pkc-cam="${c}" ${dis ? "disabled" : ""}>${esc(CAM_TH[c] || c)}</button>`).join("")}</div></div></div>`;
    h += `<div class="pkc-card"><div class="pkc-h">🕒 เวลาและมิติ</div>
      <div class="pkc-row"><div class="l" style="flex:none;width:150px">เวลาเริ่มต้นบนจอ</div><input class="pkc-range" type="range" min="0" max="23" value="${s.hour}" data-pkc-hour ${dis ? "disabled" : ""}><b data-pkc-hourtext style="width:46px;text-align:right">${pad(s.hour)}:00</b></div>
      ${tg("selfTime", "ผู้เล่นปรับเวลาเองได้", "เห็นแค่บนจอตัวเอง")}${tg("isolate", "แยกมิติตอนแต่งตัว", "ไม่เห็นคนอื่นยืนซ้อน")}${tg("clearWeather", "ให้ฟ้าแจ่มใสตอนแต่งตัว")}</div>`;
    h += `<div class="pkc-card"><div class="pkc-h">🎨 หมวดที่ผู้เล่นเห็น <span class="mu">ปิดแล้วผู้เล่นจะไม่เห็นหมวดนั้น</span></div><div class="pkc-grid">${D.groups.map((g) => { const t = GROUP_TH[g] || ["", g]; return `<div class="pkc-row"><div class="l"><span class="mu" style="display:inline-block;width:24px">${t[0]}</span>${esc(t[1])}</div>${sw(!s.hidden.includes(g), `data-pkc-hide="${g}"`, dis)}</div>`; }).join("")}</div></div>`;
    h += `<div class="pkc-card"><div class="pkc-h">🧑 แบบสำเร็จรูปและส่วนสูง</div>
      <div class="pkc-row"><div class="l">แบบสำเร็จรูปที่ให้เลือก<small>เลขแบบตามในหน้าแต่งตัว เช่น 1-5, 31-34 · ว่าง = ทุกแบบ · ตัวละครที่ใช้แบบอื่นอยู่แล้ว หน้าตาไม่เปลี่ยน</small></div><input class="in" style="width:150px" maxlength="80" placeholder="ทุกแบบ" value="${esc(s.presets || "")}" data-pkc-presets ${dis ? "disabled" : ""}><button class="btn sm p" data-pkc="presets" ${dis ? "disabled" : ""}>บันทึก</button></div>
      ${tg("heightLater", "ปรับส่วนสูงหลังบันทึก", "เปิด = ระหว่างแต่งตัว แถบส่วนสูงเปลี่ยนแค่ตัวเลข ตัวจะสูง / เตี้ยลงหลังกดบันทึก (ใช้ถ้าปรับส่วนสูงแล้วหน้าตาหาย)")}</div>`;
    h += `<div class="pkc-card"><div class="pkc-h">✍️ ชื่อตัวละคร</div>${tg("thai", "แสดงช่องคำอ่านภาษาไทย")}${tg("thaiRequired", "บังคับกรอกคำอ่านภาษาไทย", "", !s.thai)}</div>`;
    if (D.canOpen) {
      h += `<div class="pkc-card"><div class="pkc-h">🧙 ให้ผู้เล่นแต่งตัวใหม่ <span class="mu">เปิดหน้าสร้างตัวละครให้ผู้เล่นที่ออนไลน์</span></div>
        <div class="pkc-row"><input id="pkc-q" class="in" style="flex:1" placeholder="ค้นหาชื่อหรือ ID" value="${esc(q)}" data-pkc-q></div>
        <div class="pkc-pills" id="pkc-plist" style="flex-wrap:wrap;max-height:220px;overflow-y:auto">${plist()}</div></div>`;
    }
    if (D.canSet) h += `<div class="pkc-btns"><button class="btn d" data-pkc="reset">↺ กลับเป็นค่าเริ่มต้น</button><span class="mu" style="font-size:11px;align-self:center">บันทึกทันทีที่กด · สิทธิ์อยู่หัวข้อ "หน้าสร้างตัวละคร" ในหน้าจัดการยศ</span></div>`;
    return h;
  }
  let q = "";
  function plist() {
    const k = q.trim().toLowerCase();
    const list = (D.players || []).filter((p) => !k || String(p.id) === k || `${p.nickname || ""} ${p.sub || ""}`.toLowerCase().includes(k));
    if (!list.length) return `<span class="mu">${(D.players || []).length ? "ไม่พบผู้เล่นที่ค้นหา" : "ไม่มีผู้เล่นออนไลน์"}</span>`;
    return list.slice(0, 60).map((p) => `<button class="btn sm" data-pkc-for="${esc(p.id)}">[${esc(p.id)}] ${esc(p.nickname)}${SX.sub ? SX.sub(p.sub) : ""}</button>`).join("");
  }
  SX.registerPage(ID, {
    render,
    data(d) { if (!d) return false; D = d; return true; },
    click(e) {
      const b = e.target.closest("button"); if (!b || !D) return false;
      if (b.dataset.pkcToggle) { SX.act(ID, "toggle", { key: b.dataset.pkcToggle }); return true; }
      if (b.dataset.pkcHide) { SX.act(ID, "hide", { group: b.dataset.pkcHide }); return true; }
      if (b.dataset.pkcRoom) { SX.act(ID, "roomHere", { house: b.dataset.pkcRoom }); return true; }
      if (b.dataset.pkcRoomgo) { SX.act(ID, "roomGo", { house: b.dataset.pkcRoomgo }); return true; }
      if (b.dataset.pkcPt) { SX.act(ID, "pointHere", { key: b.dataset.pkcPt }); return true; }
      if (b.dataset.pkcPtgo) { SX.act(ID, "pointGo", { key: b.dataset.pkcPtgo }); return true; }
      if (b.dataset.pkcPtdel) { const k = b.dataset.pkcPtdel; SX.askText("ลบจุดเกิด", "ลบจุดนี้? ผู้เล่นจะกลับไปเกิดแบบเดิม", null, () => SX.act(ID, "pointClear", { key: k }), { ok: "ลบ", danger: true }); return true; }
      if (b.dataset.pkcCam) { SX.act(ID, "camera", { camera: b.dataset.pkcCam }); return true; }
      const a = b.dataset.pkc;
      if (a === "spotHere") { SX.askText("ตั้งจุดสร้างตัวละคร", "ใช้ตำแหน่งและทิศที่คุณยืนหันอยู่ตอนนี้ (ตัวละครจะหันหน้าไปทางนี้)", "ชื่อจุด เช่น ห้องโถงใหญ่", (name) => SX.act(ID, "spotHere", { name }), { ok: "ตั้งจุด", max: 40, value: D.s.spot ? D.s.spot.name : "" }); return true; }
      if (a === "formOn" || a === "formEdit" || a === "formOff") { SX.act(ID, a, {}); return true; }
      if (a === "spotGo") { SX.act(ID, "spotGo", {}); return true; }
      if (a === "presets") { const el = document.querySelector("[data-pkc-presets]"); SX.act(ID, "presets", { text: el ? el.value : "" }); return true; }
      if (a === "reset") { SX.askText("กลับเป็นค่าเริ่มต้น", "ตั้งค่าทั้งหมดกลับเป็นค่าเริ่มต้น (จุดสร้างตัวละคร จุดเกิด และแบบสำเร็จรูปที่ให้เลือกยังอยู่)", null, () => SX.act(ID, "reset", {}), { ok: "กลับค่าเริ่มต้น", danger: true }); return true; }
      if (b.dataset.pkcFor !== undefined) { const p = (D.players || []).find((x) => String(x.id) === String(b.dataset.pkcFor)); if (!p) return true; SX.askText("ให้แต่งตัวใหม่", `เปิดหน้าสร้างตัวละครให้ [${p.id}] ${p.nickname} ? ผู้เล่นแต่งตรงที่ยืนอยู่ ไม่ถูกวาร์ป`, null, () => SX.act(ID, "openFor", { id: String(p.id) }), { ok: "เปิดให้" }); return true; }
      return false;
    },
    input(e) { if (e.target.dataset && "pkcQ" in e.target.dataset) { q = e.target.value; const el = document.getElementById("pkc-plist"); if (el) el.innerHTML = plist(); return true; } if (e.target.dataset && "pkcHour" in e.target.dataset) { const t = document.querySelector("[data-pkc-hourtext]"); if (t) t.textContent = `${pad(e.target.value)}:00`; return true; } return false; },
    change(e) { if (e.target.dataset && "pkcHour" in e.target.dataset) { SX.act(ID, "hour", { hour: +e.target.value }); return true; } return false; },
  });
})();
