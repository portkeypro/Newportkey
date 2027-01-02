// Portkey_creator v1.24.0: หน้า "หน้าสร้างตัวละคร" ในเมนูแอดมิน sixski-admin · 4 แท็บ ใช้ชิ้นส่วนฟอร์มกลาง SX.form
(function () {
  "use strict";
  const ID = "pkcreator";
  if (!window.SX) { console.error("[Portkey_creator] sixski-admin page API (window.SX) not found"); return; }
  const SX = window.SX, esc = SX.esc, fm = () => SX.form;
  let D = null, tab = "in";
  const TABS = [["in", "ตอนเข้าเกม"], ["at", "จุดและกล้อง"], ["on", "ตอนแต่งตัว"], ["cat", "หมวดที่ให้แต่ง"]];
  const GROUPS = [["ใบหน้า", ["preset", "face", "cheek", "glasses", "eyes"]], ["ผม", ["hairStyle", "beard"]], ["รอยบนผิว", ["freckles", "moles", "scars", "mark"]], ["อื่นๆ", ["voice", "other"]]];
  const GROUP_TH = { preset: "แบบสำเร็จรูป", face: "ใบหน้า + สีผิว", cheek: "สีแก้ม", glasses: "แว่นตา", eyes: "ตาและคิ้ว", hairStyle: "ทรงผม + สีผม", beard: "หนวด + สีหนวด", freckles: "กระ", moles: "ไฝ", scars: "แผลเป็น", mark: "ปาน / ลวดลาย", voice: "เสียง", other: "หมวดอื่นที่เกมมี" };
  const CAM_TH = { near: "ใกล้ (หน้า)", mid: "กลาง (ครึ่งตัว)", far: "ไกล (ทั้งตัว)" };
  const pad = (n) => String(n).padStart(2, "0");
  const two = (a, b) => `<span class="pkc-two">${a}${b.filter(Boolean).map((x) => `<small>${x}</small>`).join("")}</span>`;
  const bad = (t) => `<em class="pkc-bad">${esc(t)}</em>`;
  const tog = (key, label, dis) => fm().tog(label, `data-pkc-toggle="${key}"`, D.s[key], dis || !D.canSet);

  function tabIn() {
    const { h, row, btns } = fm(), f = D.foundations || {};
    return h("ตัวละครใหม่") + tog("enabled", "ใช้หน้าสร้างตัวละครของเรา") + tog("letter", "จดหมายตอบรับเข้าโรงเรียนก่อน")
      + h("ข้ามหน้าจอของเกม") + tog("login", two("หน้าเลือกตัวละคร (/characters เพื่อสลับ)", [D.s.login && !f.selectorOff && bad('ยังไม่ทำงาน: ตั้ง "autoOpenOnJoin": false ใน data\\hmp-characters.json')]))
      + row(two("หน้าเลือกจุดเกิด", [!f.spawnSelectorOff && bad('ตั้ง "showSelector": false ใน data\\hmp-spawn.json')]), `<span class="adm-fm-v">${f.spawnSelectorOff ? "ข้ามแล้ว" : "ยังไม่ข้าม"}</span>`)
      + h("ชื่อตัวละคร") + tog("thai", "ช่องคำอ่านภาษาไทย") + tog("thaiRequired", "บังคับกรอกคำอ่าน", !D.s.thai)
      + h("ข้อมูล") + row("กำลังแต่งอยู่", `<span class="adm-fm-v">${D.open} คน</span>`) + row("แต่งแล้ว", `<span class="adm-fm-v">${D.done} ตัวละคร</span>`)
      + (D.canSet ? row("คืนค่าทั้งหน้านี้", btns([['data-pkc="reset"', "กลับค่าเริ่มต้น"]]), true) : "");
  }
  function tabAt() {
    const { h, row, btns } = fm(), no = !D.canSet, pt = (k) => (D.points || []).find((r) => r.key === k) || {};
    const here = (spot, place) => `ตอนนี้: <b class="pkc-at">${spot ? esc(place || `พิกัด ${spot.x}, ${spot.y}, ${spot.z}`) : "ยังไม่ได้ตั้ง"}</b>`;
    const point = (k, label, hint) => { const r = pt(k); return row(two(label, [here(r.spot, r.place), hint]), btns([[`data-pkc-pt="${k}"`, "ตั้งตรงที่ยืน", false, no], [`data-pkc-ptgo="${k}"`, "ไปดู", false, no || !r.spot], [`data-pkc-ptdel="${k}"`, "ลบ", false, no || !r.spot]]), true); };
    return h("จุดในเกม") + point("join", "เข้าเซิร์ฟ", D.join && D.join.ok === false && pt("join").spot ? bad(`เกมไม่รับจุดนี้ ${D.join.why || ""}`) : "ทุกคนโผล่ตรงนี้ตอนเข้าเกม")
      + point("newChar", "เกิดครั้งแรก", "ตัวละครใหม่ หลังกดบันทึก · ไม่ตั้ง = อยู่ที่จุดสร้างตัวละคร")
      + row(two("สร้างตัวละคร", [here(D.s.spot, D.spotPlace), "ยืนแต่งตัวที่นี่ · หันตามที่คุณหัน"]), btns([['data-pkc="spotHere"', "ตั้งตรงที่ยืน", false, no], ['data-pkc="spotGo"', "ไปดู", false, no || !D.s.spot]]), true)
      + h("กล้องตอนเริ่ม") + row("ระยะ", btns(D.cameras.map((c) => [`data-pkc-cam="${c}"`, esc(CAM_TH[c] || c), D.s.camera === c, no])), true);
  }
  function tabOn() {
    const { h, row, btns } = fm(), no = !D.canSet ? "disabled" : "";
    return h("แสงและมิติ") + row("เวลาเริ่มต้นบนจอ", `<span class="adm-fm-v"><input class="pkc-range" type="range" min="0" max="23" value="${D.s.hour}" data-pkc-hour ${no}><b data-pkc-hourtext>${pad(D.s.hour)}:00</b></span>`)
      + tog("selfTime", "ผู้เล่นปรับเวลาเองได้") + tog("isolate", "ไม่เห็นคนอื่นตอนแต่ง") + tog("clearWeather", "ฟ้าแจ่มใส")
      + h("แบบสำเร็จรูป") + row(two("แบบสำเร็จรูปที่ให้เลือก", ["เช่น 1-5, 31-34 · ว่าง = ทุกแบบ"]), `<span class="adm-fm-v"><input class="in pkc-pre" maxlength="80" placeholder="ทุกแบบ" value="${esc(D.s.presets || "")}" data-pkc-presets ${no}>${btns([['data-pkc="presets"', "บันทึก", false, !!no]])}</span>`, true);
  }
  function tabCat() {
    const { h, tog: t } = fm(), known = GROUPS.flatMap(([, l]) => l), more = D.groups.filter((g) => !known.includes(g));
    return GROUPS.map(([name, l], i) => { const on = [...l, ...(i === GROUPS.length - 1 ? more : [])].filter((g) => D.groups.includes(g)); return on.length ? h(name) + on.map((g) => t(esc(GROUP_TH[g] || g), `data-pkc-hide="${esc(g)}"`, !D.s.hidden.includes(g), !D.canSet)).join("") : ""; }).join("")
      + fm().note("ปิดแล้วผู้เล่นจะไม่เห็นหมวดนั้นในหน้าแต่งตัว");
  }
  const BODY = { in: tabIn, at: tabAt, on: tabOn, cat: tabCat };
  const render = () => (D ? `${fm().tabs("data-pkc-tab", TABS, tab)}<div class="adm-fm pkc">${BODY[tab]()}</div>` : `<div class="empty">กำลังโหลด…</div>`);

  SX.registerPage(ID, {
    render,
    data(d) { if (!d) return false; D = d; return true; },
    click(e) {
      const b = e.target.closest("button"); if (!b || !D) return false;
      const d = b.dataset;
      if (d.pkcTab) { tab = d.pkcTab; SX.renderAll(); return true; }
      if (d.pkcToggle) { SX.act(ID, "toggle", { key: d.pkcToggle }); return true; }
      if (d.pkcHide) { SX.act(ID, "hide", { group: d.pkcHide }); return true; }
      if (d.pkcPt) { SX.act(ID, "pointHere", { key: d.pkcPt }); return true; }
      if (d.pkcPtgo) { SX.act(ID, "pointGo", { key: d.pkcPtgo }); return true; }
      if (d.pkcPtdel) { SX.askText("ลบจุดเกิด", "ลบจุดนี้? ผู้เล่นจะกลับไปเกิดแบบเดิม", null, () => SX.act(ID, "pointClear", { key: d.pkcPtdel }), { ok: "ลบ", danger: true }); return true; }
      if (d.pkcCam) { SX.act(ID, "camera", { camera: d.pkcCam }); return true; }
      if (d.pkc === "spotHere" || d.pkc === "spotGo") { SX.act(ID, d.pkc, {}); return true; }
      if (d.pkc === "presets") { const el = document.querySelector("[data-pkc-presets]"); SX.act(ID, "presets", { text: el ? el.value : "" }); return true; }
      if (d.pkc === "reset") { SX.askText("กลับเป็นค่าเริ่มต้น", "ตั้งค่าทั้งหมดกลับเป็นค่าเริ่มต้น (จุดในเกม และแบบสำเร็จรูปที่ให้เลือกยังอยู่)", null, () => SX.act(ID, "reset", {}), { ok: "กลับค่าเริ่มต้น", danger: true }); return true; }
      return false;
    },
    input(e) { if (e.target.dataset && "pkcHour" in e.target.dataset) { const t = document.querySelector("[data-pkc-hourtext]"); if (t) t.textContent = `${pad(e.target.value)}:00`; return true; } return false; },
    change(e) { if (e.target.dataset && "pkcHour" in e.target.dataset) { SX.act(ID, "hour", { hour: +e.target.value }); return true; } return false; },
  });
})();
