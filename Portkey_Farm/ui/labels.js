// ป้ายเหนือกระถางของ Portkey_Farm v2.2.0 (1 ป้ายต่อกระถาง: ชื่อพืช + เวลา)
// กรอบ: "game" ข้าวหลามตัดแบบในเกม (รูปผลผลิต + เวลา) / "gold" กรอบทอง / "image" รูปของฉัน
// ปุ่มกดค้างเก็บเกี่ยว: แถบ (bar) / วงรอบปุ่ม (ring) · สี · พื้นหลัง game / gold / image · ข้อความตั้งได้
let defs = { offset: 0, styles: {}, plants: [], imageBase: "/Portkey_Bag/ui/", hv: {} };
let byId = {};
const layer = document.getElementById("layer");
const nodes = {};
const prompts = [];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function on(name, fn) { window.addEventListener(name, (e) => { let d = e.detail; if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* ข้อความ */ } } fn(d); }); }
const styleOf = (p) => defs.styles[p.type] || { frame: "game", image: "", yieldImage: "" };
function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${x}s` : `${x}s`;
}
const img = (rel) => (!rel ? "" : /^(https?:|\/|fw:)/.test(rel) ? rel : defs.imageBase + rel);
// ข้อความปุ่มเก็บ: {ชื่อ} = ชื่อพืช · ค่าเดิม "F ค้าง 🌾 เก็บเกี่ยว" ใช้แบบใหม่ "เก็บ <ชื่อพืช>"
function holdText(t, name) {
  t = String(t || "").trim();
  if (!t || /^F ค้าง 🌾 เก็บเกี่ยว$/.test(t)) t = "เก็บ {ชื่อ}";
  return t.replace(/^\s*F(\s+|$)/i, "").replace(/\{ชื่อ\}/g, name || "").trim();
}
function status(p) {
  const s = status0(p), now = Date.now() + defs.offset;
  // v3.11.0 ถึงรอบรดน้ำ = บอกเวลาที่เหลือก่อนต้นตาย (ทั้งต้นที่โตอยู่และสุกแล้ว)
  if (p.wDue && now >= p.wDue && p.wEnd) { s.text = `💧 รดน้ำ ${fmt(p.wEnd - now)}`; s.thirst = true; }
  return s;
}
function status0(p) {
  const now = Date.now() + defs.offset;
  if (p.ripe) return { text: "พร้อมเก็บ", cls: "ripe" };
  const grown = p.done + (p.from != null ? Math.min(p.cur, Math.max(0, now - p.from)) : 0);
  if (grown >= p.total) return { text: "พร้อมเก็บ", cls: "ripe" };
  return { text: fmt(p.total - grown), cls: "" };
}
function build(p) {
  const st = styleOf(p), s = status(p);
  if (st.frame === "magic" && window.PKMagic) {   // v3.10.0 แบบถังหมักของเกม · เวลา/ชื่อใต้ป้ายเหมือนเดิม · ถังที่หมักเสร็จขึ้นแค่ชื่อ
    const ripe = s.cls === "ripe", now = Date.now() + defs.offset;
    const grown = p.done + (p.from != null ? Math.min(p.cur, Math.max(0, now - p.from)) : 0);
    const pic = st.yieldImage ? `<img src="${esc(img(st.yieldImage))}" alt="">` : `<b>${esc((p.name || "?").slice(0, 1))}</b>`;
    return { magic: true, cls: `pl magic ${s.cls}${p.bin ? " bin" : ""}`, bg: "", key: `mg|${ripe}|${pic}`, mk: () => `${window.PKMagic.html(ripe, pic)}<div class="mgt"></div><div class="nm"></div>`,
      pct: ripe ? 1 : grown / Math.max(1, p.total), top: s.thirst ? s.text : ripe ? (p.bin ? "" : "พร้อมเก็บ") : s.text, name: p.name || "", thirst: !!s.thirst };
  }
  if (st.frame === "game") {
    const pic = st.yieldImage ? `<img src="${esc(img(st.yieldImage))}" alt="">` : `<b>${esc((p.name || "?").slice(0, 1))}</b>`;
    // แบบในเกม: ข้าวหลามตัดเทาเข้ม ขอบทอง รูปผลผลิต · เวลาอยู่ล่างในกรอบ · ชื่อใต้กรอบ · โตเต็มที่มีแสงม่วง
    return { cls: `pl game ${s.cls}${s.thirst ? " thirst" : ""}`, bg: "", html: `<div class="dia"><div class="in"></div><div class="pic">${pic}</div><div class="t">${esc(s.cls === "ripe" && !s.thirst ? "พร้อมเก็บ" : s.text)}</div><div class="orn"><i></i><b></b><i></i></div></div>
      <div class="nm">${esc(p.name)}</div>` };
  }
  const diamonds = st.frame === "gold" ? `<span class="d" style="left:-4px;top:-4px"></span><span class="d" style="right:-4px;top:-4px"></span><span class="d" style="left:-4px;bottom:-4px"></span><span class="d" style="right:-4px;bottom:-4px"></span>` : "";
  return { cls: `pl ${st.frame === "image" ? "image" : "gold"} ${s.cls}${s.thirst ? " thirst" : ""}`, bg: st.frame === "image" && st.image ? `url("${img(st.image)}")` : "",
    html: `${diamonds}<div class="n">${esc(p.name)}</div><div class="tm">${esc(s.text)}</div>` };
}
on("labels:defs", (d) => {
  if (!d) return;
  defs = d;
  byId = {};
  for (const p of d.plants || []) byId[p.id] = p;
  for (const id of Object.keys(nodes)) if (!byId[id]) { nodes[id].remove(); delete nodes[id]; }
});
on("labels:frame", (f) => {
  if (!f) return;
  const shown = new Set();
  for (const it of f.list || []) {
    const p = byId[it.id]; if (!p) continue;
    shown.add(it.id);
    let el = nodes[it.id];
    if (!el) { el = document.createElement("div"); layer.appendChild(el); nodes[it.id] = el; }
    const b = build(p);
    const key = b.magic ? b.key + b.cls : b.html + b.cls + b.bg;
    if (el._k !== key) { el._k = key; el.innerHTML = b.magic ? b.mk() : b.html; el.className = b.cls; el.style.backgroundImage = b.bg; el._mg = null; if (b.magic) { window.PKMagic.init(el); el._mt = el.querySelector(".mgt"); el._mn = el.querySelector(".nm"); } }
    if (b.magic && el._mg) {
      el._mg.pct = b.pct;
      if (el._mt.textContent !== b.top || el._mt._v !== !!b.top) { el._mt.textContent = b.top; el._mt._v = !!b.top; el._mt.style.display = b.top ? "" : "none"; } if (el._mt._th !== b.thirst) { el._mt._th = b.thirst; el._mt.classList.toggle("thirst", !!b.thirst); }
      if (el._mn.textContent !== b.name) el._mn.textContent = b.name;
    }
    el.classList.toggle("target", f.target === it.id);
    el.style.display = "";
    el.style.opacity = it.a;
    el.style.left = `${it.x * 100}%`;
    el.style.top = `${it.y * 100}%`;
    // v3.10.0 ถังหมัก (c): กลางข้าวหลามตัดอยู่ตรงจุดที่ตั้ง จะได้ทับป้ายของเกมพอดีทุกขนาด
    el.style.transformOrigin = it.c ? "50% 63px" : "";
    el.style.transform = it.c ? `translate(-50%, -63px) scale(${it.s.toFixed(3)})` : `translate(-50%, -100%) scale(${it.s.toFixed(3)})`;
  }
  for (const [id, el] of Object.entries(nodes)) if (!shown.has(id)) el.style.display = "none";
  // ป้ายลอยปุ่ม F (แสดงอันเดียว: อันที่ใกล้ที่สุด)
  const pr = f.prompts || [];
  for (let i = 0; i < Math.max(pr.length, prompts.length); i++) {
    const it = pr[i];
    let el = prompts[i];
    if (!it) { if (el) el.style.display = "none"; continue; }
    if (!el) { el = document.createElement("div"); el.className = "fprompt"; layer.appendChild(el); prompts[i] = el; }
    const hv = defs.hv || {};
    const k = `<span class="key">${esc(it.key)}</span>`;
    let html, cls = `fprompt ${it.kind}`;
    if (it.kind === "harvest") {
      const text = holdText(hv.text, it.name);
      const pct = Math.round((it.prog || 0) * 100);
      html = hv.mode === "tap"   // v3.22.0 กดทีเดียว = ไม่มีวง / แถบกดค้าง
        ? `<span class="row">${k}<span class="lbl">${esc(text)}</span></span>`
        : hv.style === "bar"
        ? `<span class="row">${k}<span class="lbl">${esc(text)}</span></span>${pct > 0 ? `<div class="hold"><i style="width:${pct}%"></i></div>` : ""}`
        : `<span class="row"><span class="kr"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" class="bg"/><circle cx="18" cy="18" r="16" class="fg" pathLength="100" style="stroke-dasharray:${pct} 100"/></svg>${k}</span><span class="lbl">${esc(text)}</span></span>`;
      cls += ` hv-${hv.style === "bar" ? "bar" : "ring"} hc-${hv.color || "gold"} hb-${hv.bg || "game"}`;
      if (hv.bg === "image" && hv.bgImage) html += `<style>.fprompt.hb-image{background-image:url("${esc(img(hv.bgImage))}")}</style>`;
      // v2.6.5 สีเอง · ขนาดวง · ความหนาวง
      el.style.setProperty("--hc", /^#[0-9a-f]{6}$/i.test(String(hv.hex || "")) ? hv.hex : "");
      el.style.setProperty("--rs", String(Number(hv.ringSz) || 1)); el.style.setProperty("--rw", String([1.5, 2.5, 4][(Number(hv.ringW) || 2) - 1] || 2.5));
    } else {
      html = `<span class="row">${k}<span class="lbl">${esc(it.text || "ปลูก")}</span></span>`;
      // v3.19.0 ป้าย F ตัวกลาง: ปุ่มปลูก/รดน้ำ/ถัง ใช้พื้นหลังเดียวกับปุ่มเก็บ
      const bg = defs.fpShared ? hv.bg || "game" : "game";
      cls += ` hb-${bg}`;
      if (bg === "image" && hv.bgImage) html += `<style>.fprompt.hb-image{background-image:url("${esc(img(hv.bgImage))}")}</style>`;
    }
    if (el._k !== html) { el._k = html; el.innerHTML = html; }
    el.className = cls;
    el.style.display = "";
    el.style.left = `${it.x * 100}%`;
    el.style.top = `${it.y * 100}%`;
    el.style.transform = `translate(-50%, -100%) scale(${Number(it.s) || Number(defs.promptScale) || 1})`;
  }
});
// v2.6.3 ตำแหน่ง/ขนาดที่ตั้งในเกม (สัดส่วนของจอ) · ไม่มีค่า = ตำแหน่งเดิมใน CSS
function placeGot(box, p) {
  if (!box || !p) return;
  box.style.left = `${(Number(p.x) || 0) * 100}%`; box.style.top = `${(Number(p.y) || 0) * 100}%`;
  box.style.transform = `translateY(-50%) scale(${Number(p.s) || 1})`; box.style.setProperty("--gi", String(Number(p.img) || 1));
}
function placeSteal(box, p) {
  if (!box || !p) return;
  box.style.left = `${(Number(p.x) || 0) * 100}%`; box.style.top = `${(Number(p.y) || 0) * 100}%`;
  box.style.transform = `translateX(-50%) scale(${Number(p.s) || 1})`;
}
// การ์ด "ได้รับ" ตอนเก็บเกี่ยว: ชิดซ้าย กลางจอ (แบบ Herb)
on("labels:got", (d) => {
  if (!d) return;
  const box = document.getElementById("got");
  placeGot(box, d.pos);
  const add = (html, bad) => {
    const t = document.createElement("div");
    t.className = bad ? "card bad" : "card";
    t.innerHTML = html;
    box.appendChild(t);
    while (box.children.length > 6) box.firstChild.remove();
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 450); }, bad ? 3600 : Math.max(1, Math.min(30, Number(d.sec) || 4)) * 1000 - 400);
  };
  for (const it of d.items || []) {
    const pic = it.img ? `<img src="${esc(img(it.img))}" alt="">` : "<b>🌿</b>";
    add(`<span class="ic">${pic}</span><span class="tx"><span class="q">+${Number(it.qty) || 1}</span> ${esc(it.label)}${it.note ? `<small>${esc(it.note)}</small>` : ""}</span>`, false);
  }
  if (d.bad) add(`<span class="ic"><b>🎒</b></span><span class="tx">${esc(d.bad)}</span>`, true);
});
// v2.3.4 แถบแจ้งเตือนถูกขโมย: บนกลางจอ
on("labels:steal", (d) => {
  if (!d || !d.msg) return;
  let box = document.getElementById("steal");
  if (!box) { box = document.createElement("div"); box.id = "steal"; document.body.appendChild(box); }
  placeSteal(box, d.pos);
  const t = document.createElement("div");
  t.className = "sb";
  t.innerHTML = `<b>🚨</b><span>${esc(d.msg)}</span>`;
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 450); }, 6000);
});
on("labels:toast", (d) => {
  if (!d || !d.msg) return;
  const box = document.getElementById("toasts");
  const t = document.createElement("div");
  t.textContent = d.msg;
  if (d.ok === false) t.className = "bad";
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 450); }, 2600);
});
// v3.0.0 แผงคำแนะนำตอนวาง/ลองในเกม (ขวากลางจอ) · on:false = ซ่อน · ส่งแค่ info = อัปเดตบรรทัดสถานะ
const mini = { on: false, hide: false, d: {}, end: 0, timer: 0 };
const kName = (k) => { k = String(k || ""); return k ? k.charAt(0).toUpperCase() + k.slice(1) : ""; };
function miniDraw() {
  const box = document.getElementById("mini"); if (!box) return;
  if (!mini.on || mini.hide) { box.className = ""; box.textContent = ""; return; }
  const d = mini.d, left = mini.end ? Math.max(0, Math.ceil((mini.end - Date.now()) / 1000)) : 0;
  box.className = "on"; box.textContent = "";
  const add = (cls, text) => { const el = document.createElement("div"); el.className = cls; el.textContent = text; box.appendChild(el); return el; };
  if (d.title) add("t", d.title);
  if (d.label) add("l", d.label);
  if (d.info) add("i", d.info);
  for (const ln of d.lines || []) { const r = add("k", ""); const k = String((ln && ln[0]) || ""); if (k) { const kb = document.createElement("kbd"); kb.textContent = k; r.appendChild(kb); r.appendChild(document.createTextNode(" ")); } r.appendChild(document.createTextNode(String((ln && ln[1]) || ""))); }
  const r = add("k", ""); const kb = document.createElement("kbd"); kb.textContent = kName(d.key) || "Home"; r.appendChild(kb); r.appendChild(document.createTextNode(d.seconds ? " หยุด แล้วกลับเมนู" : " เสร็จ กลับเมนู"));
  if (left) add("i", `อีก ${left} วินาที`);
}
on("labels:miniHide", (d) => { mini.hide = !!(d && d.hide); miniDraw(); });   // v3.2.0 หน้าต่างวางกระถางเปิดอยู่ = ซ่อน (มีแผงของตัวเอง)
on("labels:mini", (d) => {
  if (!d) return;
  if (d.on === false) { mini.on = false; clearInterval(mini.timer); mini.timer = 0; return miniDraw(); }
  if (d.title !== undefined || d.lines !== undefined) { mini.d = { ...d }; mini.end = d.seconds ? Date.now() + d.seconds * 1000 : 0; clearInterval(mini.timer); mini.timer = mini.end ? setInterval(miniDraw, 500) : 0; }
  else if (mini.on) mini.d.info = d.info;
  else return;
  mini.on = true; miniDraw();
});
// v3.10.0 ขยับป้ายแบบถังหมัก (แถบไหล / ไฟพลิ้ว) ทุกเฟรม
(function magicLoop() { try { if (window.PKMagic) window.PKMagic.tick(Object.values(nodes)); } catch { /* ไม่เป็นไร */ } requestAnimationFrame(magicLoop); })();
if (typeof callEvent === "function") callEvent("labels:ready", null);
