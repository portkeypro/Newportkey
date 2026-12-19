// =====================================================================
// หน้ากระเป๋า (ลอยกลางจอ)
// ชี้ไอเท็ม = ดูรายละเอียด / คลิกขวา = เมนู / ลากแถบหัว = ย้ายหน้าต่าง
// =====================================================================
let data = null;
let cat = "all";
let selId = "";
let ctxItem = null;
let firstOpen = true;
let openAnim = true;
const messages = [];

const $ = (id) => document.getElementById(id);
const esc = PK.esc;
const keyLabel = (k) => String(k || "").replace(/^numpad|^num/i, "Num").toUpperCase().replace(/^NUM/, "Num");

// ---------------------------------------------------------------------
// วาดหน้าจอ
// ---------------------------------------------------------------------
function icon(it, size) {
  return it.image ? `<img class="pic" src="${esc(it.image)}" data-fb="${esc(it.icon || "📦")}" alt=""${size ? ` style="width:${size}px;height:${size}px"` : ""}>` : `<div class="icon">${esc(it.icon || "📦")}</div>`;
}
function catOf(id) { return (data.categories || []).find((c) => c.id === id); }

function render() {
  if (!data) return;
  $("sid").textContent = `ID ${String(data.sid).padStart(3, "0")}`;
  $("who").textContent = data.name;
  $("money").textContent = `💰 ${data.money} ${data.currency}`;
  const ratio = Math.min(1, data.weight / Math.max(1, data.maxWeight));
  $("wt-text").textContent = `${data.weight} / ${data.maxWeight}`;
  $("wt-bar").style.width = `${ratio * 100}%`;
  $("wt-bar").style.background = ratio >= .9 ? "#f87171" : ratio >= .7 ? "#facc15" : "#4ade80";

  // แท็บหมวด: ทั้งหมด / ติดดาว / หมวดที่มีของ
  const count = (fn) => data.items.filter(fn).length;
  const tabs = [["all", `ทั้งหมด (${data.items.length})`], ["fav", `⭐ ติดดาว (${count((x) => x.fav)})`]];
  for (const c of data.categories || []) {
    const n = count((x) => x.category === c.id);
    if (n) tabs.push([c.id, `${c.icon || ""} ${c.label} (${n})`]);
  }
  if (!tabs.some((t) => t[0] === cat)) cat = "all";
  $("cats").innerHTML = tabs.map(([id, label]) => `<button data-cat="${esc(id)}" class="${id === cat ? "on" : ""}">${esc(label)}</button>`).join("");

  const list = data.items.filter((x) => cat === "all" || (cat === "fav" ? x.fav : x.category === cat));
  $("grid").innerHTML = list.map((it, i) => `
    <div class="slot ${it.id === selId ? "sel" : ""}" data-item="${esc(it.id)}" style="animation-delay:${Math.min(i, 20) * 25}ms">
      ${it.fav ? `<span class="fav">⭐</span>` : ""}${it.hot >= 0 ? `<span class="hk">${it.hot + 1}</span>` : ""}
      ${icon(it)}<span class="q">${it.count}</span>
    </div>`).join("") || `<div class="empty-note">${cat === "all" ? "กระเป๋าว่างเปล่า" : "ไม่มีของในหมวดนี้"}</div>`;

  $("hot").innerHTML = data.hot.map((h) => {
    const it = h.itemId && data.items.find((x) => x.id === h.itemId);
    return `<div class="hs" ${it ? `data-item="${esc(it.id)}"` : ""}><span class="k">${esc(keyLabel(h.key))}</span>${it ? `${icon(it, 40)}<span class="q">${it.count}</span>` : ""}</div>`;
  }).join("");

  renderDetail();
  renderMsgs();
}

function renderDetail() {
  const it = data.items.find((x) => x.id === selId);
  if (!it) {
    $("detail").innerHTML = `<div class="big"><div class="icon" style="opacity:.25">🎒</div></div><div class="muted">ชี้ที่ไอเท็มเพื่อดูรายละเอียด · คลิกขวาเพื่อใช้งาน</div>`;
    return;
  }
  const c = catOf(it.category);
  const hk = it.hot >= 0 ? keyLabel(data.hot[it.hot].key) : "-";
  $("detail").innerHTML = `
    <div class="big">${icon(it)}</div>
    <h2>${esc(it.label)}</h2>
    ${it.desc ? `<div class="desc">${esc(it.desc)}</div>` : ""}
    <div class="kv">
      <span>หมวด</span><span>${c ? `${esc(c.icon || "")} ${esc(c.label)}` : "-"}</span>
      <span>จำนวน</span><span>${it.count} / ${it.max}</span>
      <span>น้ำหนัก</span><span>${it.weight} ต่อชิ้น (รวม ${it.weight * it.count})</span>
      ${(it.cmds || []).length ? `<span>คลิกขวา</span><span>${it.cmds.map((c) => esc(c.name)).join(" · ")}</span>` : ""}
      <span>ปุ่มลัด</span><span>${esc(hk)}</span>
    </div>`;
}

function addMsg(text, ok = true) {
  messages.unshift({ text, ok });
  messages.length = Math.min(messages.length, 5);
  renderMsgs();
}
function renderMsgs() {
  const warn = data && data.weight / Math.max(1, data.maxWeight) >= .9
    ? [`<div class="bad">⚠ กระเป๋าเหลือที่ ${Math.max(0, data.maxWeight - data.weight)} ชิ้น</div>`] : [];
  $("msgs").innerHTML = warn.concat(messages.map((m) => `<div class="${m.ok ? "ok" : "bad"}">${m.ok ? "✓" : "✗"} ${esc(m.text)}</div>`)).join("")
    || `<div class="muted">-</div>`;
}

// ---------------------------------------------------------------------
// เมนูคลิกขวา
// ---------------------------------------------------------------------
function showCtx(it, x, y) {
  ctxItem = it;
  const hotBtns = data.hot.map((h, i) => `<button data-hot="${i}" title="${esc(keyLabel(h.key))}" ${it.hot === i ? 'style="border-color:var(--gold);color:var(--gold)"' : ""}>${i + 1}</button>`).join("");
  $("ctx").innerHTML = `
    ${(it.cmds || []).map((c) => `<button data-cmd="${esc(c.key)}">▸ ${esc(c.name)}</button>`).join("")}
    ${(it.cmds || []).length ? "<hr>" : ""}
    <button data-c="give">🎁 ให้…</button>
    <button data-c="fav">${it.fav ? "⭐ เลิกติดดาว" : "⭐ ติดดาว"}</button>
    <div class="muted" style="font-size:12px;padding:4px 10px 0">⌨️ ตั้งปุ่มลัด</div>
    <div class="sub">${hotBtns}<button data-hot="-1" title="เอาออก">✕</button></div>
    <hr><button data-c="drop" class="danger">🗑️ ทิ้ง…</button>`;
  const m = $("ctx");
  m.classList.add("show");
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = `${Math.min(x, window.innerWidth - w - 8)}px`;
  m.style.top = `${Math.min(y, window.innerHeight - h - 8)}px`;
}
function hideCtx() { $("ctx").classList.remove("show"); ctxItem = null; }

document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  const s = e.target.closest("[data-item]");
  if (!s || !data) return hideCtx();
  const it = data.items.find((x) => x.id === s.dataset.item);
  if (!it) return hideCtx();
  selId = it.id;
  renderDetail();
  showCtx(it, e.clientX, e.clientY);
});

// ---------------------------------------------------------------------
// กล่องโต้ตอบ (ทิ้ง / ให้ / แจ้งเตือน)
// ---------------------------------------------------------------------
function dialog(html, onOk) {
  $("dlg-box").innerHTML = html;
  $("dlg").classList.add("show");
  const first = $("dlg-box").querySelector("input");
  if (first) first.focus();
  $("dlg-box").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.ok && onOk && onOk() === false) return;
    $("dlg").classList.remove("show");
  };
}
function dropDialog(it) {
  dialog(`<b style="color:var(--gold)">🗑️ ทิ้ง${esc(it.label)}?</b>
    <div class="row"><label>จำนวน</label><input id="dq" type="number" min="1" max="${it.count}" value="1" style="width:80px"><span class="muted">จาก ${it.count}</span></div>
    <div class="muted" style="font-size:12px">ของที่ทิ้งจะหายไปถาวร ไม่สามารถเก็บคืนได้</div>
    <div class="row" style="justify-content:flex-end"><button class="btn alt">ยกเลิก</button><button class="btn bad" data-ok="1">ยืนยันทิ้ง</button></div>`,
  () => { const n = Math.max(1, Math.min(it.count, parseInt($("dq").value, 10) || 1)); PK.send("pk:drop", { itemId: it.id, qty: n }); });
}
function giveDialog(it) {
  dialog(`<b style="color:var(--gold)">🎁 ให้${esc(it.label)}</b>
    <div class="row"><label>ID ผู้รับ</label><input id="gs" type="number" min="1" style="width:90px"><label>จำนวน</label><input id="gq" type="number" min="1" max="${it.count}" value="1" style="width:70px"></div>
    <div class="muted" style="font-size:12px">ต้องยืนใกล้ผู้รับไม่เกิน ${data.giveRangeM} เมตร</div>
    <div class="row" style="justify-content:flex-end"><button class="btn alt">ยกเลิก</button><button class="btn" data-ok="1">ให้</button></div>`,
  () => {
    const sid = parseInt($("gs").value, 10);
    if (!sid) { PK.toast("ใส่ ID ผู้รับก่อน", false); return false; }
    PK.send("pk:give", { itemId: it.id, sid, qty: Math.max(1, parseInt($("gq").value, 10) || 1) });
  });
}
PK.on("pk:alert", (d) => {
  if (!d) return;
  addMsg(`${d.title}: ${d.text}`, false);
  dialog(`<b style="color:#fca5a5">${esc(d.title)}</b><div>${esc(d.text)}</div><div class="row" style="justify-content:flex-end"><button class="btn">ตกลง</button></div>`);
});

// ---------------------------------------------------------------------
// คลิก / ชี้
// ---------------------------------------------------------------------
document.addEventListener("click", (e) => {
  const c = e.target.closest("#ctx button");
  if (c && ctxItem) {
    const it = ctxItem;
    hideCtx();
    if (c.dataset.hot !== undefined) return PK.send("pk:hot", { itemId: it.id, slot: Number(c.dataset.hot) });
    if (c.dataset.cmd) return PK.send("pk:use", { itemId: it.id, cmd: c.dataset.cmd });
    if (c.dataset.c === "fav") return PK.send("pk:fav", { itemId: it.id });
    if (c.dataset.c === "give") return giveDialog(it);
    if (c.dataset.c === "drop") return dropDialog(it);
    return;
  }
  hideCtx();
  const t = e.target.closest("[data-cat]");
  if (t) { cat = t.dataset.cat; render(); return; }
  const s = e.target.closest("[data-item]");
  if (s) { selId = s.dataset.item; render(); }
});
document.addEventListener("mouseover", (e) => {
  const s = e.target.closest(".slot[data-item], .hs[data-item]");
  if (s && data && s.dataset.item !== selId) { selId = s.dataset.item; renderDetail(); document.querySelectorAll(".slot").forEach((x) => x.classList.toggle("sel", x.dataset.item === selId)); }
});

// ---------------------------------------------------------------------
// ลากย้ายหน้าต่าง + จำตำแหน่ง
// ---------------------------------------------------------------------
const POS_KEY = "portkey.bag.pos";
function loadPos() {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) || "null");
    if (p && typeof p.x === "number") place(p.x, p.y);
  } catch { /* ใช้กลางจอ */ }
}
function place(x, y) {
  const w = $("win");
  x = Math.max(0, Math.min(window.innerWidth - 120, x));
  y = Math.max(0, Math.min(window.innerHeight - 60, y));
  w.classList.add("placed");
  w.style.left = `${x}px`;
  w.style.top = `${y}px`;
}
$("drag").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || e.target.closest("button")) return;
  const w = $("win");
  const r = w.getBoundingClientRect();
  const dx = e.clientX - r.left, dy = e.clientY - r.top;
  w.classList.remove("anim");
  const move = (ev) => place(ev.clientX - dx, ev.clientY - dy);
  const up = () => {
    document.removeEventListener("mousemove", move);
    document.removeEventListener("mouseup", up);
    try { localStorage.setItem(POS_KEY, JSON.stringify({ x: parseFloat(w.style.left), y: parseFloat(w.style.top) })); } catch { /* ไม่เป็นไร */ }
  };
  document.addEventListener("mousemove", move);
  document.addEventListener("mouseup", up);
});
$("drag").addEventListener("dblclick", () => {
  // ดับเบิลคลิกแถบหัว = กลับไปกลางจอ
  const w = $("win");
  w.classList.remove("placed"); w.style.left = ""; w.style.top = "";
  try { localStorage.removeItem(POS_KEY); } catch { /* ไม่เป็นไร */ }
});

// ---------------------------------------------------------------------
PK.on("pk:boot", (d) => { openAnim = !(d && d.openAnim === false); });
PK.on("pk:data", (d) => {
  data = d;
  if (selId && !data.items.some((x) => x.id === selId)) selId = "";
  if (firstOpen) {
    firstOpen = false;
    loadPos();
    if (openAnim) { $("win").classList.add("anim"); $("grid").classList.add("anim"); setTimeout(() => $("grid").classList.remove("anim"), 900); }
  }
  render();
});
PK.on("pk:msg", (d) => d && addMsg(d.msg, d.ok !== false));
PK.ready();
