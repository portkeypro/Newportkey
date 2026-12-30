// หน้าต่างปลูกสมุนไพร (v3.6.0 ตามแบบใหม่ สว่าง/มืด): รายละเอียด › เลือกเมล็ด › เลือกปุ๋ย แล้วกด "เริ่มปลูก"
// · เปิดมาไม่เลือกอะไรให้ ผู้เล่นเลือกเองทั้งเมล็ดและปุ๋ย
// · เมล็ด/ปุ๋ยเกินหน้า = ลูกศรซ้ายขวาเลื่อนทั้งแผง
// · คำเตือน = กระดาษแดงล่างจอของแจ้งเตือนกลาง (ไม่มี = กระดาษในหน้านี้)
// · เลือกเมล็ด = ต้นโปร่งขึ้นในกระถาง (เห็นคนเดียว)
const SEED_PAGE = 8, FERT_PAGE = 4;
let data = null, seed = null, fert = null, sent = false, seedPage = 0, fertPage = 0, warnTimer = null, lastPrev = "";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function send(name, payload) { if (typeof callEvent === "function") callEvent(name, payload == null ? null : JSON.stringify(payload)); }
function on(name, fn) { window.addEventListener(name, (e) => { let d = e.detail; if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* ข้อความ */ } } fn(d); }); }
const pic = (it, fb) => (it && it.image ? `<img src="${esc(it.image)}" data-fb="${esc((it && it.icon) || fb)}" alt="">` : `<span class="ic">${esc((it && it.icon) || fb)}</span>`);
document.addEventListener("error", (e) => {
  const im = e.target;
  if (im && im.tagName === "IMG" && im.dataset.fb !== undefined) { const d = document.createElement("span"); d.className = "ic"; d.textContent = im.dataset.fb; im.replaceWith(d); }
  else if (im && im.tagName === "IMG" && im.classList.contains("pic")) im.remove();
}, true);

// เวลา: เกิน 60 นาที = ชั่วโมง + นาที · เกิน 24 ชั่วโมง = วัน + ชั่วโมง
function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return `${sec} วินาที`;
  const min = Math.round(sec / 60);
  if (min <= 60) return `${min} นาที`;
  const h = Math.floor(min / 60), m = min % 60;
  if (h < 24) return m ? `${h} ชั่วโมง ${m} นาที` : `${h} ชั่วโมง`;
  const d = Math.floor(h / 24), hh = h % 24;
  return hh ? `${d} วัน ${hh} ชั่วโมง` : `${d} วัน`;
}
const fertOn = () => !!(data && data.fertOn) && !cp();
// v3.8.0 ถังหมักปุ๋ย: หน้าต่างเดียวกัน · แผงบน = เลือกสูตร · รายละเอียด = ของที่ต้องใส่ (มี/ต้องใช้) · ปุ่ม = เริ่มหมัก
const cp = () => !!(data && data.mode === "compost");
function compostSeeds(d) {
  return (d.recipes || []).map((r) => ({ key: r.id, name: r.label, image: r.out.image, icon: r.out.icon || "🧪", count: r.out.n, why: d.busy ? "" : r.ok ? "" : "ของไม่พอ", cp: r }));
}
const speedOf = (f) => Math.min(90, Math.max(0, Number(f && f.ab && f.ab.speed) || 0));
// จำนวนต้นที่จะลงจริง: ช่องว่าง เมล็ด จำนวนต่อคน (คิดที่เซิร์ฟแล้ว) และปุ๋ย 1 ถุงต่อต้น
const count = () => (seed ? Math.max(0, Math.min(seed.max, fert ? fert.count : fertOn() ? 0 : Infinity)) : 0);
const manaNeed = () => (seed ? count() * (seed.cost || 0) : 0);
function fertEffects(f, sec) {
  const ab = (f && f.ab) || {}, out = [];
  if (speedOf(f)) out.push(`เร่งเวลาเติบโต เหลือ ${fmtTime(sec * (1 - speedOf(f) / 100))}`);
  if (Number(ab.yield) && Number(ab.yield) !== 1) out.push(`ผลผลิต ×${ab.yield}`);
  if (Number(ab.seed)) out.push(`คืนเมล็ด +${ab.seed}%`);
  if (Number(ab.keep)) out.push(`อยู่นานขึ้น ${ab.keep} นาที`);
  if (ab.water) out.push("สายน้ำพิเศษ");
  if (ab.done) out.push("เอฟเฟกต์ตอนปลูก");
  if (ab.stage) out.push("ประกายตอนโต");
  if (ab.glow) out.push("เรืองแสง");
  return out;
}

function pager(kind, list, page, per, cellHtml, empty) {
  if (!list.length) return `<div class="empty">${empty}</div>`;
  const pages = Math.ceil(list.length / per), p = Math.min(page, pages - 1);
  const cells = list.slice(p * per, p * per + per).map(cellHtml).join("") + (kind === "seed" ? `<div class="cell nil"></div>`.repeat(Math.max(0, per - list.slice(p * per, p * per + per).length)) : "");
  const arrows = pages > 1 ? `<button class="ar l" data-pg="${kind}:-1" ${p === 0 ? "disabled" : ""} title="ก่อนหน้า"></button><button class="ar r" data-pg="${kind}:1" ${p >= pages - 1 ? "disabled" : ""} title="ถัดไป"></button>` : "";
  const dots = pages > 1 ? `<div class="dots">${Array.from({ length: pages }, (_, i) => `<i class="${i === p ? "on" : ""}"></i>`).join("")}</div>` : "";
  return `${arrows}<div class="grid">${cells}</div>${dots}`;
}
function render() {
  if (!data) return;
  const seeds = data.seeds || [], ferts = data.ferts || [];
  $("ttl").textContent = cp() ? data.name || "ถังหมักปุ๋ย" : "ปลูกสมุนไพร";
  document.querySelector(".tag.s").textContent = cp() ? "เลือกสูตร" : "เลือกเมล็ด";
  $("go").textContent = cp() ? "เริ่มหมัก" : "เริ่มปลูก";
  $("seedPg").innerHTML = pager("seed", seeds, seedPage, SEED_PAGE, (x) => `<div class="cell ${x.why ? "off" : ""} ${seed && seed.key === x.key ? "on" : ""}" data-seed="${esc(x.key)}" title="${esc(x.name)}${x.why ? ` · ${esc(x.why)}` : ""}">
      ${x.why ? `<span class="why">${esc(x.why)}</span>` : ""}${pic(x, "🌱")}<span class="n">${x.count}</span></div>`, (cp() ? "<b>ยังไม่มีสูตรทำปุ๋ย</b>" : "<b>ไม่มีเมล็ดในกระเป๋า</b>ซื้อเมล็ดได้ที่ร้านค้า"));
  $("fertTag").hidden = !fertOn();
  $("fertPg").hidden = !fertOn();
  if (fertOn()) $("fertPg").innerHTML = pager("fert", ferts, fertPage, FERT_PAGE, (f) => `<div class="cell ${fert && fert.itemId === f.itemId ? "on" : ""}" data-fert="${esc(f.itemId)}" title="${esc(f.label)}">
      ${pic(f, "🧪")}<span class="n">${f.count}</span></div>`, "<b>ไม่มีปุ๋ยในกระเป๋า</b>ซื้อปุ๋ยได้ที่ร้านค้า");
  renderDetail();
  $("go").classList.toggle("off0", !seed || (fertOn() && !fert) || (cp() && (!!data.busy || !seed.cp.ok)));
  preview();
}
function renderCompost(box) {
  if (data.busy) { box.innerHTML = `<div class="empty"><b>${esc(data.busy)}</b></div>`; return; }
  if (!seed) { box.innerHTML = `<div class="empty">${(data.recipes || []).length ? "<b>เลือกสูตรด้านล่าง<br>เพื่อดูรายละเอียด</b>" : "<b>ยังไม่มีสูตรทำปุ๋ย</b>"}</div>`; return; }
  const r = seed.cp;
  const rows = [
    `<div class="rw"><span>ระยะเวลาหมัก</span><i></i><b>${esc(fmtTime(r.min * 60))}</b></div>`,
    `<div class="rw"><span>ได้ปุ๋ย</span><i></i><b>${esc(r.out.label)} ${r.out.n} ถุง</b></div>`,
    r.ok ? "" : `<div class="fxl lack">ของไม่พอ · ${esc(r.ings.filter((g) => g.count < g.need).map((g) => `${g.label} ขาด ${g.need - g.count}`).join(", "))}</div>`,
  ].join("");
  const ys = r.ings.map((g) => `<div class="yw"><div class="yi" title="${esc(g.label)}">${pic(g, "📦")}</div><div class="yp ${g.count < g.need ? "lack" : ""}">${g.count}/${g.need}</div></div>`).join("");
  box.innerHTML = `<div class="top">${r.out.image ? `<div class="picw"><img class="pic" src="${esc(r.out.image)}" alt=""></div>` : ""}<div class="tr">
      <div class="pn">${esc(seed.name)}</div>${rows}</div></div>
    ${ys ? `<div class="yb"><div class="sh">ของที่ต้องใส่</div><div class="yl${r.ings.length > 4 ? " many" : ""}">${ys}</div></div>` : ""}`;
}
function renderDetail() {
  const box = $("det");
  if (cp()) return renderCompost(box);
  if (!seed) { box.innerHTML = `<div class="empty">${(data.seeds || []).length ? (fertOn() ? "<b>เลือกเมล็ดและปุ๋ยด้านล่าง<br>เพื่อดูรายละเอียด</b>" : "<b>เลือกเมล็ดด้านล่าง<br>เพื่อดูรายละเอียด</b>") : "<b>ยังไม่มีเมล็ดให้ปลูก</b>"}</div>`; return; }
  const n = count(), sec = seed.sec || 0;
  const fx = fert ? fertEffects(fert, sec) : [];
  const rows = [
    `<div class="rw"><span>กระถางนี้ปลูกได้</span><i></i><b>${seed.free} ต้น</b></div>`,
    `<div class="rw"><span>ระยะเวลาเติบโต</span><i></i><b>${esc(fmtTime(sec))}</b></div>`,
    data.manaOn ? `<div class="rw"><span>มานาที่ใช้ปลูก</span><i></i><b>${(fert || !fertOn() ? count() : seed.max) * (seed.cost || 0)} แต้ม</b></div>` : "",
    fertOn() ? `<div class="rw"><span>ปุ๋ยที่เลือกใช้</span><i></i><b>${fert ? esc(fert.label) : "ยังไม่ได้เลือก"}</b></div>` : "",
    fertOn() && fert ? `<div class="fxl ${fx.length ? "" : "plain"}">${fx.length ? esc(fx.join(" · ")) : "ธรรมดา (ไม่มีสถานะพิเศษ)"}</div>` : "",
    n >= 1 && n < seed.free ? `<div class="fxl plain">ปลูกได้ ${n} จาก ${seed.free} ช่อง (${esc(fert && fert.count < seed.max ? `มีปุ๋ย ${fert.count} ถุง` : seed.lim || "ของไม่พอ")})</div>` : "",
  ].join("");
  const ys = (seed.yields || []).map((y) => { const p = Number(y.pct); const low = Number.isFinite(p) && p < 100; return `<div class="yw"><div class="yi" title="${esc(y.label)}${low ? ` · โอกาส ${p}%` : ""}">${pic(y, "📦")}</div>${low ? `<div class="yp">${p}%</div>` : ""}</div>`; }).join("");   // v3.5.0 % โอกาสออก
  box.innerHTML = `<div class="top">${seed.pickImage ? `<div class="picw"><img class="pic" src="${esc(seed.pickImage)}" alt=""></div>` : ""}<div class="tr">
      <div class="pn">${esc(seed.name)} <span class="sz">${esc(seed.sizeTh)}</span></div>${rows}</div></div>
    ${ys ? `<div class="yb"><div class="sh">ผลผลิตที่มีโอกาสได้</div><div class="yl${seed.yields.length > 4 ? " many" : ""}">${ys}</div></div>` : ""}`;
}
// ต้นโปร่งในกระถาง: ส่งเฉพาะตอนเปลี่ยน
function preview() {
  if (cp()) return;
  const sig = seed ? `${seed.key}:${count() || seed.free}` : "";
  if (sig === lastPrev) return;
  lastPrev = sig;
  send("pick:prev", seed ? { type: seed.key, n: count() || seed.free } : { type: "" });
}
function warn(text) { send("pick:say", { text: String(text).replace(/\s*\n\s*/g, " ") }); }
// v3.6.1 เลือกเมล็ดหรือปุ๋ยแล้ว = เก็บคำเตือนทันที
function unwarn() { clearTimeout(warnTimer); $("warn").hidden = true; send("pick:clear"); }
on("pick:paper", (d) => {
  const w = $("warn");
  w.textContent = (d && d.text) || ""; w.hidden = false;
  clearTimeout(warnTimer);
  warnTimer = setTimeout(() => { w.hidden = true; }, 4000);
});
function pickSeed(key) { const s = (data.seeds || []).find((x) => x.key === key); if (!s || (s.why && !cp())) return; seed = s; unwarn(); render(); }   // ถังหมัก: สูตรที่ของไม่พอก็กดดูได้ว่าขาดอะไร
function pickFert(id) { const f = (data.ferts || []).find((x) => x.itemId === id); if (!f || f.count < 1) return; fert = f; unwarn(); render(); }
function plant() {
  if (sent || !data) return;
  if (cp()) {
    if (data.busy) return warn(data.busy);
    if (!seed) return warn("เลือกสูตรก่อน");
    if (!seed.cp.ok) return warn("ของไม่พอ\nไม่สามารถหมักได้");
    sent = true;
    return send("pick:ok", { type: seed.key });
  }
  if (!seed) return warn("เลือกเมล็ดที่จะปลูกก่อน");
  if (fertOn() && !fert) return warn((data.ferts || []).length ? "เลือกปุ๋ยก่อน" : "คุณไม่มีปุ๋ย\nไม่สามารถปลูกได้");
  if (count() < 1) return warn("ปลูกไม่ได้\nเมล็ดหรือปุ๋ยไม่พอ");
  if (data.manaOn && Number(data.mana) < manaNeed()) return warn("คุณมีมานาไม่พอ\nไม่สามารถปลูกได้");
  sent = true;
  send("pick:ok", { type: seed.key, fert: fert ? fert.itemId : "" });
}
function turn(kind, dir) {
  const list = kind === "seed" ? data.seeds || [] : data.ferts || [], per = kind === "seed" ? SEED_PAGE : FERT_PAGE;
  const pages = Math.max(1, Math.ceil(list.length / per));
  if (kind === "seed") seedPage = Math.max(0, Math.min(pages - 1, seedPage + dir)); else fertPage = Math.max(0, Math.min(pages - 1, fertPage + dir));
  render();
}
document.addEventListener("click", (e) => {
  const t = e.target;
  const pg = t.closest && t.closest("[data-pg]");
  if (pg) { if (!pg.disabled) { const [k, d] = pg.dataset.pg.split(":"); turn(k, Number(d)); } return; }
  const c = t.closest && t.closest(".cell");
  if (c && c.dataset.seed) return pickSeed(c.dataset.seed);
  if (c && c.dataset.fert) return pickFert(c.dataset.fert);
  if (t.id === "x") return send("pick:close");
  if (t.id === "go") return plant();
});
document.addEventListener("keydown", (e) => {
  if (!data) return;
  if (e.key === "Escape" || e.key === "Backspace") return send("pick:close");
  if (e.key === "Enter") return plant();
  if (e.key === "ArrowLeft") return turn("seed", -1);
  if (e.key === "ArrowRight") return turn("seed", 1);
  const n = Number((/^Digit(\d)$/.exec(e.code || "") || [])[1] || e.key);   // เลขอ่านจากตำแหน่งปุ่ม แป้นไทยก็กดได้
  if (n >= 1 && n <= 8) { const s = (data.seeds || [])[seedPage * SEED_PAGE + n - 1]; if (s) pickSeed(s.key); }
});
// ขนาด/ฝั่งที่แอดมินตั้ง · ย่อทั้งแผ่นให้สูงพอดีจอ
function fit() {
  const w = $("w"), ui = (data && data.ui) || {};
  const k = (window.innerHeight * 0.767 / 1212) * ((Number(ui.scale) || 100) / 100);
  w.className = ui.side === "left" ? "left" : "right";
  w.style.transform = `scale(${k})`;
  w.style.top = `${window.innerHeight * 74 / 900}px`;
}
window.addEventListener("resize", fit);
on("pick:data", (d) => {
  if (!d) return;
  // กระถางเดิมส่งข้อมูลใหม่ = คงที่เลือกไว้ · เปิดใหม่ = ยังไม่เลือกอะไร
  const same = data && data.id === d.id, sk = same && seed ? seed.key : "", fk = same && fert ? fert.itemId : "";
  data = d; sent = false;
  if (d.mode === "compost") d.seeds = compostSeeds(d);
  const seeds = d.seeds || [], ferts = d.ferts || [];
  seed = seeds.find((x) => x.key === sk && (!x.why || d.mode === "compost")) || null; fert = ferts.find((f) => f.itemId === fk && f.count > 0) || null;
  seedPage = seed ? Math.floor(seeds.indexOf(seed) / SEED_PAGE) : 0; fertPage = 0;
  const w = $("w"); w.hidden = false; fit(); w.classList.add("anim");
  render();
});
on("pick:warn", (d) => { sent = false; warn((d && d.text) || "ปลูกไม่ได้"); });
on("pick:dark", (d) => document.documentElement.classList.toggle("dark", !!(d && d.on)));
send("pick:ready");
