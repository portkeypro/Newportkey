// v2.0.0 หน้าต่างปลูก: เมล็ด › ปุ๋ย › สรุป · กดปลูกจึงหักเมล็ด ปุ๋ย และมานา
// v2.3.4 ปุ๋ยหลายชนิด (เลื่อนได้) · ใต้ชื่อปุ๋ยบอกความสามารถ · ไม่ได้ตั้งปุ๋ยไว้ = ข้ามขั้นปุ๋ย
// v2.9.1 หน้าตากรอบม่วงตามภาพ + ช่องรายละเอียดใต้กรอบที่เปลี่ยนตามเมาส์ (แสดงอย่างเดียว ลอจิกการเลือกและการปลูกเหมือนเดิม)
let data = null, step = 1, seed = null, fert = null, sent = false, hov = null;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function send(name, payload) { if (typeof callEvent === "function") callEvent(name, payload == null ? null : JSON.stringify(payload)); }
function on(name, fn) { window.addEventListener(name, (e) => { let d = e.detail; if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* ข้อความ */ } } fn(d); }); }
const pic = (it, fb) => (it.image ? `<img class="pic" src="${esc(it.image)}" data-fb="${esc(it.icon || fb)}" alt="">` : `<div class="icon">${esc(it.icon || fb)}</div>`);
const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? `${h} ชม. ${m} นาที` : m ? `${m} นาที` : `${sec} วินาที`; };
document.addEventListener("error", (e) => {
  const im = e.target;
  if (im && im.tagName === "IMG" && im.dataset.fb !== undefined) { const d = document.createElement("div"); d.className = "icon"; d.textContent = im.dataset.fb; im.replaceWith(d); }
}, true);
// จำนวนที่ปลูกได้จริงเมื่อเลือกปุ๋ยแล้ว
const count = () => (seed ? Math.min(seed.max, fert ? fert.count : Infinity) : 0);
const fertOn = () => !!(data && data.fertOn !== false && (data.ferts || []).length);
const abOf = (f) => f.abText || (f.mult && f.mult !== 1 ? `🌾 ผลผลิต ×${f.mult}` : "ไม่มีผลพิเศษ");
function render() {
  if (!data) return;
  $("title").textContent = `🌱 ปลูก · ${data.name || "กระถาง"}`;
  $("mana").textContent = data.manaOn ? `🔷 มานา ${Math.floor(data.mana)}` : "";
  for (const el of document.querySelectorAll(".steps span")) { const s = Number(el.dataset.s); el.className = s === step ? "on" : s < step ? "done" : ""; }
  for (const i of [1, 2, 3]) $(`p${i}`).hidden = step !== i;
  $("back").hidden = step === 1; $("go").hidden = step !== 3;
  const seeds = data.seeds || [];
  $("seeds").innerHTML = seeds.map((x, i) => `<div class="slot ${x.why ? "off" : ""} ${seed && seed.key === x.key ? "sel" : ""}" data-seed="${esc(x.key)}" title="${esc(x.why || "")}">
      ${pic(x, "🌱")}<span class="q">${x.count}</span>${i < 9 ? `<span class="num">${i + 1}</span>` : ""}<div class="nm">${esc(x.name)}<small>(${esc(x.sizeTh)})</small></div>
      ${x.why ? `<span class="why">${esc(x.why)}</span>` : `<span class="sz">${x.cost ? `🔷 ${x.cost}/ต้น` : ""}</span>`}</div>`).join("")
    || `<div class="empty">ไม่มีเมล็ดในกระเป๋า · ซื้อเมล็ดได้ที่ร้านค้า</div>`;
  const ferts = data.ferts || [];
  $("ferts").innerHTML = ferts.map((f, i) => `<div class="slot wide ${f.count < 1 ? "off" : ""} ${fert && fert.itemId === f.itemId ? "sel" : ""}" data-fert="${esc(f.itemId)}">
      ${pic(f, "🧪")}<span class="q">${f.count}</span>${i < 9 ? `<span class="num">${i + 1}</span>` : ""}<div class="nm">${esc(f.label)}<small>${esc(abOf(f))}</small></div>
      ${f.count < 1 ? `<span class="why">ไม่มีในกระเป๋า</span>` : ""}</div>`).join("");
  if (step === 2 && !ferts.some((f) => f.count > 0)) $("ferts").insertAdjacentHTML("afterend", "");
  $("hint").textContent = step === 2 && !ferts.some((f) => f.count > 0) ? "ไม่มีปุ๋ยที่ใช้ได้ในกระเป๋า · ซื้อปุ๋ยได้ที่ร้านค้า · กดยกเลิกได้ ไม่เสียอะไร" : "Esc ปิด · ยังไม่เสียอะไรจนกว่าจะกดปลูก";
  const stepsEl = document.querySelector(".steps");
  if (stepsEl) stepsEl.classList.toggle("nofert", !fertOn());
  if (step === 3 && seed && (fert || !fertOn())) {
    const n = count();
    $("sum").innerHTML = `<div class="row big">${pic(seed, "🌱")}<div><b>${esc(seed.name)}</b> <span class="muted">(${esc(seed.sizeTh)})</span><div class="muted">โตเต็มที่ใน ${fmt(seed.sec)} · ${seed.stages} ขั้น</div></div></div>
      <table>
        <tr><td>จำนวนที่ปลูก</td><td><b>${n}</b> ต้น${n < seed.free ? ` <span class="warn">(ปลูกได้ ${n} จาก ${seed.free} ช่อง)</span>` : ""}</td></tr>
        <tr><td>เมล็ด</td><td>${n} <span class="muted">(มี ${seed.count})</span></td></tr>
        ${fert ? `<tr><td>${esc(fert.label)}</td><td>${n} <span class="muted">(มี ${fert.count}) · ${esc(abOf(fert))}</span></td></tr>` : ""}
        ${data.manaOn ? `<tr><td>มานา</td><td>${n * seed.cost} <span class="muted">(มี ${Math.floor(data.mana)})</span></td></tr>` : ""}
      </table>
      <div class="muted">กระถางนี้จะล็อกจนกว่าจะเก็บเกี่ยว</div>`;
    $("go").disabled = n < 1;
  }
  $("detail").hidden = step === 3;
  renderDetail();
}
function pickSeed(key) { const s = (data.seeds || []).find((x) => x.key === key); if (!s || s.why) return; seed = s; fert = null; step = fertOn() ? 2 : 3; render(); }
function pickFert(id) { const f = (data.ferts || []).find((x) => x.itemId === id); if (!f || f.count < 1) return; fert = f; step = 3; render(); }
function plant() { if (sent || !seed || (!fert && fertOn()) || count() < 1) return; sent = true; send("pick:ok", { type: seed.key, fert: fert ? fert.itemId : "" }); }
document.addEventListener("click", (e) => {
  const sl = e.target.closest(".slot");
  if (sl && sl.dataset.seed) return pickSeed(sl.dataset.seed);
  if (sl && sl.dataset.fert) return pickFert(sl.dataset.fert);
  const id = e.target.id;
  if (id === "close" || id === "cancel") return send("pick:close");
  if (id === "back") { step = Math.max(1, step - 1 - (step === 3 && !fertOn() ? 1 : 0)); render(); }
  if (id === "go") plant();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return send("pick:close");
  if (e.key === "Enter" && step === 3) return plant();
  if (e.key === "Backspace" && step > 1) { step = Math.max(1, step - 1 - (step === 3 && !fertOn() ? 1 : 0)); return render(); }
  const n = Number(e.key);
  if (!(n >= 1 && n <= 9) || !data) return;
  if (step === 1 && data.seeds && data.seeds[n - 1]) pickSeed(data.seeds[n - 1].key);
  else if (step === 2 && data.ferts && data.ferts[n - 1]) pickFert(data.ferts[n - 1].itemId);
});
// v2.9.1 ช่องรายละเอียดใต้กรอบ: แสดงอย่างเดียว ไม่เปลี่ยนการเลือกหรือการปลูก
function renderDetail() {
  const box = $("detail");
  if (!box || !data || step === 3) return;
  if (step === 1) {
    const list = data.seeds || [];
    const s = (hov && hov.t === "seed" && list.find((x) => x.key === hov.k)) || seed || list[0];
    box.innerHTML = s ? seedDetail(s) : `<div class="muted">ไม่มีเมล็ดในกระเป๋า</div>`;
  } else {
    const list = data.ferts || [];
    const f = (hov && hov.t === "fert" && list.find((x) => x.itemId === hov.k)) || fert || list[0];
    box.innerHTML = f ? fertDetail(f) : `<div class="muted">ไม่มีปุ๋ยในกระเป๋า</div>`;
  }
}
function seedDetail(s) {
  const mana = data.manaOn && s.cost ? `<dt>มานาต่อต้น</dt><dd>🔷 ${s.cost}</dd>` : "";
  const foot = s.why ? `<div class="foot bad">${esc(s.why)}</div>` : `<div class="foot">ช่องว่างสำหรับขนาดนี้ ${s.free} ช่อง</div>`;
  return `<h2>${esc(s.name)}</h2>${pic(s, "🌱")}
    <dl><dt>ขนาด</dt><dd>${esc(s.sizeTh)}</dd>${mana}<dt>ในกระเป๋า</dt><dd>${s.count} เมล็ด</dd><dt>โตเต็มที่ใน</dt><dd>${fmt(s.sec)} · ${s.stages} ขั้น</dd></dl>${foot}`;
}
function fertDetail(f) {
  const foot = f.count < 1 ? `<div class="foot bad">ไม่มีในกระเป๋า</div>` : `<div class="foot">${esc(abOf(f))}</div>`;
  return `<h2>${esc(f.label)}</h2>${pic(f, "🧪")}
    <dl><dt>ในกระเป๋า</dt><dd>${f.count} ถุง</dd></dl>${foot}`;
}
document.addEventListener("mouseover", (e) => {
  const sl = e.target && e.target.closest ? e.target.closest(".slot") : null;
  if (!sl) return;
  const k = sl.dataset.seed ? { t: "seed", k: sl.dataset.seed } : sl.dataset.fert ? { t: "fert", k: sl.dataset.fert } : null;
  if (!k || (hov && hov.t === k.t && hov.k === k.k)) return;
  hov = k;
  renderDetail();
});
on("pick:data", (d) => { if (!d) return; data = d; sent = false; step = 1; seed = null; fert = null; hov = null; render(); });
send("pick:ready");
