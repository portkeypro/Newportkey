// =====================================================================
// หน้ากระเป๋า v1.7.3 (กระเป๋าหนังแบบรูปวาด)
// ชี้/คลิกไอเท็ม = ดูรายละเอียด · คลิกขวาไอเท็ม = เมนู · คลิกขวาช่องเงิน = ให้เงินคนที่ยืนใกล้
// ลากตัวกระเป๋า = ย้ายหน้าต่าง (ดับเบิลคลิก = กลับกลางจอ) · เปิดครั้งแรกหลังเข้าเกมอยู่กลางจอ
// =====================================================================
let data = null;
let cat = "all";
let selId = "";
let ctxItem = null;
let firstOpen = true;
let openAnim = true;
let dlgState = null;          // หน้าต่างที่เปิดอยู่ { kind: "money"|"item"|"drop"|"store"|"alert", ... }
let scale = 1;

const ART_W = 1513, ART_H = 980;
const TAB_X0 = 172, TAB_STEP = 147, TAB_MAX = 6;
const $ = (id) => document.getElementById(id);
const esc = PK.esc;
const fmt = (n) => Number(n || 0).toLocaleString("en-US");

// เงินหลักล้าน: 1.23ล้าน (ชี้ค้างดูยอดเต็ม)
function moneyText(m) {
  m = Number(m || 0);
  return m >= 1e6 ? `${(Math.floor(m / 1e4) / 100).toLocaleString("en-US")}ล้าน` : fmt(m);
}

// ---------------------------------------------------------------------
// ย่อ/ขยายก้อนกระเป๋าตามจอ + ลากย้าย
// ---------------------------------------------------------------------
// v1.7.3: ตำแหน่งตอนเปิดตั้งได้ใน F6 › หน้าตากระเป๋า
//   center = กลางจอทุกครั้ง · session = จำจนออกเกม (เกมจำให้) · save = จำถาวรในเครื่องผู้เล่น
const POS_KEY = "portkey.bag.pos3";
try { localStorage.removeItem("portkey.bag.pos2"); } catch { /* ไม่เป็นไร */ }
let pos = null;               // มุมซ้ายบนของกระเป๋า (พิกเซลจอ) null = กลางจอ
let bootPos = null;           // ตำแหน่งที่เกมจำไว้ (โหมด session)
const posMode = () => (data && data.look && data.look.posMode) || "center";
function savePos() {
  if (posMode() === "session") PK.send("pk:pos", pos || { reset: true });
  if (posMode() === "save") { try { if (pos) localStorage.setItem(POS_KEY, JSON.stringify(pos)); else localStorage.removeItem(POS_KEY); } catch { /* ไม่เป็นไร */ } }
}
function startPos() {
  const m = posMode();
  if (m === "session") return bootPos;
  if (m === "save") { try { const p = JSON.parse(localStorage.getItem(POS_KEY) || "null"); if (p && typeof p.x === "number") return p; } catch { /* กลางจอ */ } }
  return null;
}
let ui = 1;                   // ขนาดเมนู/หน้าต่าง/ตัวหนังสือรายละเอียด (ไม่เล็กกว่านี้)
function layout() {
  const pct = Math.max(30, Math.min(100, Number(data && data.bagScale) || 60)) / 100;
  // ขนาดอ้างอิงที่จอสูง 1080 แล้วไม่ให้ล้นจอ
  scale = Math.min(pct * (window.innerHeight / 1080), (window.innerWidth * 0.98) / ART_W, (window.innerHeight * 0.98) / ART_H);
  const w = ART_W * scale, h = ART_H * scale;
  let x = (window.innerWidth - w) / 2, y = (window.innerHeight - h) / 2;
  if (pos) { x = Math.max(-w + 160, Math.min(window.innerWidth - 160, pos.x)); y = Math.max(0, Math.min(window.innerHeight - 80, pos.y)); }
  const s = $("win");
  s.style.left = `${x}px`; s.style.top = `${y}px`;
  s.style.transform = `scale(${scale})`;
  // เมนู หน้าต่าง และตัวหนังสือรายละเอียด ไม่เล็กกว่า 80% ของจอ 1080p
  ui = Math.max(scale, 0.8 * window.innerHeight / 1080);
  const L = (data && data.look) || {};
  document.documentElement.style.setProperty("--ui", ui * ((L.mSize || 100) / 100));
  $("detail").style.setProperty("--k", Math.max(1, ui / scale) * ((L.dSize || 100) / 100));
  $("dlg-box").style.left = `${x + w / 2}px`; $("dlg-box").style.top = `${y + h / 2}px`;
  $("note").style.left = `${x + w / 2}px`; $("note").style.top = `${y + h * 0.86}px`;
  placeSub();
}
window.addEventListener("resize", layout);
// ลากได้จากป้ายชื่อหรือตัวหนังกระเป๋า (ไม่ใช่ปุ่ม/ช่อง/แท็บ)
const isGrip = (t) => t === $("bg") || !!t.closest("#drag");
$("win").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || !isGrip(e.target)) return;
  e.preventDefault();
  const r = $("win").getBoundingClientRect();
  const dx = e.clientX - r.left, dy = e.clientY - r.top;
  const move = (ev) => { pos = { x: ev.clientX - dx, y: ev.clientY - dy }; layout(); };
  const up = () => {
    document.removeEventListener("mousemove", move);
    document.removeEventListener("mouseup", up);
    savePos();
  };
  document.addEventListener("mousemove", move);
  document.addEventListener("mouseup", up);
});
$("win").addEventListener("dblclick", (e) => { if (!isGrip(e.target)) return; pos = null; savePos(); layout(); });

// ---------------------------------------------------------------------
// v1.7.3: ลากไอเท็มไปวางช่องอื่น (ช่องมีของ = สลับกัน) · จำแยกของแต่ละคนที่เซิร์ฟ
// ---------------------------------------------------------------------
let canDrag = false, drag = null, justDragged = false;
$("grid").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || !(canDrag || (data && data.subBag)) || dlgState) return;   // v2.28.0 เปิดกระเป๋าแยกอยู่ = ลากไปใส่ได้เสมอ
  const cell = e.target.closest(".cell[data-item]");
  if (!cell) return;   // v2.8.0 ของเฉพาะตัว (สมุด/บัตร/จดหมาย) ลากย้ายได้แล้ว
  e.preventDefault();
  drag = { id: cell.dataset.item, cell, x: e.clientX, y: e.clientY, ghost: null };
});
// v2.28.0 ลากของจากหน้าต่างกระเป๋าแยกกลับกระเป๋าหลัก
$("sub").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || dlgState) return;
  const cell = e.target.closest(".cell[data-sitem]");
  if (!cell) return;
  e.preventDefault();
  drag = { id: cell.dataset.sitem, cell, fromSub: true, x: e.clientX, y: e.clientY, ghost: null };
});
document.addEventListener("mousemove", (e) => {
  if (!drag) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    hideCtx();
    const img = drag.cell.querySelector(".pic, .icon");
    const g = document.createElement("div");
    g.className = "ghost";
    g.innerHTML = img ? img.outerHTML : "";
    const gs = drag.fromSub ? 62 * ui : 92 * scale;
    g.style.width = `${gs}px`; g.style.height = `${gs}px`;
    document.body.appendChild(g);
    drag.ghost = g;
    drag.cell.classList.add("lifted");
  }
  drag.ghost.style.left = `${e.clientX}px`; drag.ghost.style.top = `${e.clientY}px`;
  document.querySelectorAll(".cell.over, .subwin.over").forEach((x) => x.classList.remove("over"));
  const t = document.elementFromPoint(e.clientX, e.clientY);
  if (drag.fromSub) { if (t && t.closest("#win")) $("win").querySelector("#grid").classList.add("over"); return; }
  if (t && t.closest("#sub")) { $("sub").classList.add("over"); const sc = t.closest("#sub .cell"); if (sc) sc.classList.add("over"); return; }
  const over = canDrag && t && t.closest("#grid .cell[data-idx]");
  if (over && over !== drag.cell) over.classList.add("over");
});
document.addEventListener("mouseup", (e) => {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.ghost) return;
  justDragged = true;
  d.ghost.remove();
  d.cell.classList.remove("lifted");
  document.querySelectorAll(".cell.over, .subwin.over, .grid.over").forEach((x) => x.classList.remove("over"));
  const t = document.elementFromPoint(e.clientX, e.clientY);
  // v2.28.0 ย้ายระหว่างกระเป๋าหลักกับกระเป๋าแยก
  if (d.fromSub) { if (t && t.closest("#win")) askStore(d.id, "out"); return; }
  if (t && t.closest("#sub")) return askStore(d.id, "in");
  if (!canDrag) return;
  const over = t && t.closest("#grid .cell[data-idx]");
  if (!over || over === d.cell) return;
  // v2.9.0 ช่องหน้าล็อกไว้: บัตร/สมุด/ไม้ ขยับไม่ได้ · ของโปรดสลับกันเองได้ · ของอื่นวางทับกลุ่มหน้าไม่ได้
  const byId = (id) => (data.items || []).find((x) => x.id === id);
  const me = byId(d.id), tgt = over.dataset.item ? byId(over.dataset.item) : null;
  if (me && me.pinned) return note("บัตร สมุด และไม้กายสิทธิ์ ล็อกไว้ช่องหน้า ย้ายไม่ได้", false);
  if (me && me.fav) { if (!tgt || !tgt.fav || tgt.pinned) return note("ของโปรดสลับได้เฉพาะกับของโปรดด้วยกัน", false); }
  else if ((tgt && (tgt.pinned || tgt.fav)) || (!tgt && cat === "all" && Number(over.dataset.idx) < (Number(data.headN) || 0))) return note("ช่องหน้าสงวนไว้ให้บัตร สมุด ไม้กายสิทธิ์ และของโปรด", false);
  if (over.dataset.item) PK.send("pk:move", { itemId: d.id, swap: over.dataset.item });
  else if (cat === "all") PK.send("pk:move", { itemId: d.id, to: Number(over.dataset.idx) });
});

// ตำแหน่งเมาส์บนภาพ 1513×980
function toArt(clientX, clientY) {
  const r = $("win").getBoundingClientRect();
  return { x: (clientX - r.left) / scale, y: (clientY - r.top) / scale };
}

// ---------------------------------------------------------------------
// วาดหน้าจอ
// ---------------------------------------------------------------------
function pic(it) {
  return it.image ? `<img class="pic" src="${esc(it.image)}" data-fb="${esc(it.icon || "📦")}" alt="">` : `<div class="icon">${esc(it.icon || "📦")}</div>`;
}
function catOf(id) { return (data.categories || []).find((c) => c.id === id); }
function tabsList() {
  // แท็บแรก "ทั้งหมด" ตามด้วยหมวดจาก F6 › หมวดหมู่ (เรียงตามลำดับที่ตั้งไว้ แสดงได้ 5 หมวด)
  return [{ id: "all", label: "ทั้งหมด" }, ...(data.categories || []).slice(0, TAB_MAX - 1).map((c) => ({ id: c.id, label: c.label }))];
}

const STAR = `<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24"><path d="M12 1.5l2.2 7.3 7.3 2.2-7.3 2.2L12 20.5l-2.2-7.3L2.5 11l7.3-2.2z" fill="#f6d27a" stroke="#fff1c4" stroke-width=".8"/></svg>`;

// สีช่องเงิน/ID และหลอดน้ำหนัก ตามสีกระเป๋า [บน, ล่าง, ขอบ, หลอด]
const SKIN_COLORS = {
  dark: ["#211b18", "#2f2825", "#3f3530", "#1f1a17"],
  gryffindor: ["#271619", "#382427", "#4c2f33", "#251517"],
  ravenclaw: ["#1a1d25", "#272c35", "#343b48", "#181c23"],
  hufflepuff: ["#34260f", "#4a3a1e", "#644d24", "#31240e"],
  slytherin: ["#1a241a", "#273328", "#344636", "#182219"],
};
let skin = "dark";

function render() {
  if (!data) return;
  const house = data.house || "none";
  // v1.7.1: สีกระเป๋า "dark" = น้ำตาลเข้มทุกบ้าน / "house" = สีประจำบ้าน (ไม่มีบ้าน = น้ำตาลเข้ม)
  const byHouse = data.bagTone === "house" && house !== "none";
  skin = byHouse ? house : "dark";
  const bgSrc = `skin/bg-${byHouse ? "house" : "dark"}-${house}.webp`;
  if (!$("bg").src.endsWith(bgSrc)) $("bg").src = bgSrc;
  $("crest").src = `skin/crest-${house}.png`;
  const P = SKIN_COLORS[skin], win = $("win");
  win.style.setProperty("--slot", `url(skin/skin/${skin}/slot.png)`);
  ["--p0", "--p1", "--p2", "--p3"].forEach((k, i) => win.style.setProperty(k, P[i]));

  // แท็บ
  const tabs = tabsList();
  if (!tabs.some((t) => t.id === cat)) cat = "all";
  $("tabs").innerHTML = tabs.map((t, i) => `
    <button class="tab ${t.id === cat ? "on" : ""}" data-cat="${esc(t.id)}" style="left:${TAB_X0 + i * TAB_STEP}px">
      ${t.id === cat ? `<img class="skin act" src="skin/skin/${skin}/tab-active.png" alt="">` : `<img class="skin idle" src="skin/skin/${skin}/tab-idle.png" alt="">`}
      ${t.id === "all" ? STAR : ""}<span>${esc(t.label)}</span>
    </button>`).join("");

  // ช่องไอเท็ม · อย่างน้อย 24 ช่อง
  //   เรียงอัตโนมัติ: ไอเท็มโปรดขึ้นก่อน (เซิร์ฟเรียงมาให้) · v1.7.3 ผู้เล่นลากจัดเอง: แท็บทั้งหมดวางตามเลขช่อง แท็บหมวดเรียงตามลำดับเดียวกัน
  const list = data.items.filter((x) => cat === "all" || x.category === cat);
  const bySlot = !!data.custom && cat === "all";
  const cells = [];
  if (bySlot) list.forEach((it) => { if (it.slot < 9999) cells[it.slot] = it; });
  else list.forEach((it, i) => { cells[i] = it; });
  const n = Math.max(24, Math.ceil((cells.length + (bySlot ? 1 : 0)) / 6) * 6);
  let html = "";
  for (let i = 0; i < n; i++) {
    const it = cells[i];
    html += it
      ? `<button class="cell has ${it.id === selId ? "sel" : ""}" data-item="${esc(it.id)}" data-idx="${i}" aria-label="${esc(it.label)}" style="animation-delay:${Math.min(i, 20) * 25}ms">
          ${pic(it)}${it.fav ? `<span class="fav">★</span>` : ""}${it.virtual ? "" : `<span class="q">${it.count}<small>/${it.max}</small></span>`}</button>`
      : `<div class="cell" data-idx="${i}"></div>`;
  }
  $("grid").innerHTML = html;
  canDrag = !!(data.look && data.look.itemDrag);

  // น้ำหนัก (ใกล้เต็ม 90% ขึ้นไป = สีแดง)
  const ratio = Math.min(1, data.weight / Math.max(1, data.maxWeight));
  const full = ratio >= 0.9;
  $("wt-text").textContent = `${data.weight} / ${data.maxWeight}`;
  $("wt-text").classList.toggle("full", full);
  $("wt-bar").style.width = `${Math.round(300 * ratio)}px`;
  $("wt-bar").classList.toggle("full", full);

  // เงิน + ID
  const mt = moneyText(data.money);
  $("money").textContent = mt;
  $("money").style.fontSize = `${mt.length <= 5 ? 26 : mt.length <= 7 ? 23 : 21}px`;
  $("money-cur").textContent = data.currency;
  $("money").parentElement.title = `${fmt(data.money)} ${data.currency} · คลิกขวาเพื่อให้คนอื่น`;
  const gt = moneyText(data.galleon);
  $("galleon").textContent = gt;
  $("galleon").style.fontSize = `${gt.length <= 4 ? 26 : 21}px`;
  $("galleon-cur").textContent = data.galleonName || "เกลเลียน";
  $("galleon").parentElement.title = `${fmt(data.galleon)} ${data.galleonName || "เกลเลียน"} · คลิกขวาเพื่อให้คนอื่น`;
  $("sid").textContent = String(data.sid || 0);

  renderDetail();
  renderSub();
}

// ---------------------------------------------------------------------
// v2.28.0 หน้าต่างกระเป๋าแยก: คลิกขวากระเป๋า › 👜 เปิดกระเป๋า · ของข้างในใช้ไม่ได้จนกว่าจะย้ายกลับ
// ---------------------------------------------------------------------
const SUB_POS_KEY = "portkey.bag.subpos";
let subPos = null;   // มุมซ้ายบนของหน้าต่างกระเป๋าแยก (null = ข้างกระเป๋าหลัก)
try { const p = JSON.parse(localStorage.getItem(SUB_POS_KEY) || "null"); if (p && typeof p.x === "number" && typeof p.y === "number") subPos = p; } catch { /* ข้างกระเป๋าหลัก */ }
function subItem(id) { return data && data.subBag ? data.subBag.items.find((x) => x.id === id) : null; }
function renderSub() {
  const el = $("sub"), sb = data && data.subBag;
  el.classList.toggle("show", !!sb);
  if (!sb) { el.innerHTML = ""; return; }
  const cells = [];
  for (let i = 0; i < sb.cells; i++) {
    const it = sb.items[i];
    cells.push(it
      ? `<button class="cell has" data-sitem="${esc(it.id)}" title="${esc(it.label)} x${it.count} · คลิกขวาหรือลากเพื่อย้ายกลับ">${pic(it)}<span class="q">${it.count}<small>/${it.max}</small></span></button>`
      : `<div class="cell"></div>`);
  }
  const ratio = Math.min(1, sb.weight / Math.max(1, sb.cap)), full = ratio >= 0.9;
  el.innerHTML = `<header class="hd" id="sub-drag" title="ลากเพื่อย้ายหน้าต่าง · ดับเบิลคลิกเพื่อกลับข้างกระเป๋า">${pic(sb)}<h3>${esc(sb.label)}</h3><button class="x" id="sub-x" title="ปิด" aria-label="ปิด">✕</button></header>
    <div class="sgrid">${cells.join("")}</div>
    <p class="shint">ของในกระเป๋านี้ใช้ไม่ได้ ต้องย้ายกลับกระเป๋าหลักก่อน</p>
    <footer class="ft"><span>น้ำหนัก</span><b class="${full ? "full" : ""}">${sb.weight} / ${sb.cap}</b><div class="tr"><i class="${full ? "full" : ""}" style="width:${Math.round(100 * ratio)}%"></i></div></footer>`;
  placeSub();
}
function placeSub() {
  const el = $("sub");
  if (!el.classList.contains("show")) return;
  const w = el.offsetWidth * ui, h = el.offsetHeight * ui;
  let x, y;
  if (subPos) { x = subPos.x; y = subPos.y; }
  else {
    const r = $("win").getBoundingClientRect();
    x = r.right + 12; y = r.top + r.height * 0.08;
    if (x + w > window.innerWidth - 8) x = r.left - w - 12;   // ขวาไม่พอ = ไปซ้าย
    if (x < 8) x = window.innerWidth - w - 8;                  // ซ้ายก็ไม่พอ = ชิดขวาจอ (ทับกระเป๋าได้)
  }
  x = Math.max(-w + 120, Math.min(window.innerWidth - 120, x)); y = Math.max(0, Math.min(window.innerHeight - 60, y));
  el.style.left = `${x}px`; el.style.top = `${y}px`;
}
$("sub").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || !e.target.closest("#sub-drag") || e.target.closest("#sub-x")) return;
  e.preventDefault();
  const r = $("sub").getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  const move = (ev) => { subPos = { x: ev.clientX - dx, y: ev.clientY - dy }; placeSub(); };
  const up = () => {
    document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up);
    try { localStorage.setItem(SUB_POS_KEY, JSON.stringify(subPos)); } catch { /* ไม่เป็นไร */ }
  };
  document.addEventListener("mousemove", move); document.addEventListener("mouseup", up);
});
$("sub").addEventListener("dblclick", (e) => {
  if (!e.target.closest("#sub-drag")) return;
  subPos = null; try { localStorage.removeItem(SUB_POS_KEY); } catch { /* ไม่เป็นไร */ }
  placeSub();
});
$("sub").addEventListener("click", (e) => { if (e.target.closest("#sub-x")) { hideCtx(); PK.send("pk:subClose", {}); } });
/** ถามจำนวนก่อนย้าย (มีชิ้นเดียว = ย้ายเลย) · dir "in" = ไปกระเป๋าแยก, "out" = กลับกระเป๋าหลัก */
function askStore(itemId, dir) {
  const sb = data && data.subBag;
  if (!sb) return;
  const it = dir === "in" ? data.items.find((x) => x.id === itemId) : subItem(itemId);
  if (!it) return;
  if (dir === "in" && it.virtual) return note("บัตร สมุด และไม้กายสิทธิ์ ใส่ในกระเป๋าแยกไม่ได้", false);
  if (dir === "in" && it.bag) return note("ใส่กระเป๋าไว้ในกระเป๋าไม่ได้", false);
  if (it.count <= 1) return PK.send("pk:store", { bag: sb.id, itemId, qty: 1, dir });
  dlgState = { kind: "store", bag: sb.id, itemId, dir, amt: String(it.count), err: "" };
  drawDlg();
}

function renderDetail() {
  const it = data && data.items.find((x) => x.id === selId);
  if (!it) {
    $("detail").innerHTML = `<img class="idle-img" src="skin/skin/${skin}/panel-idle.png" alt=""><div class="idle-txt"><span>เลือกไอเทม</span><span>เพื่อดูรายละเอียด</span></div>`;
    return;
  }
  const c = catOf(it.category);
  const cmds = (it.cmds || []).map((x) => x.name).join(" · ") || "-";
  // v1.7.3: เลือกได้ใน F6 ว่าจะโชว์อะไร
  const S = (data.look && data.look.show) || {};
  const on = (k) => S[k] !== false;
  const kv = [
    on("cat") ? `<span>หมวด</span><span>${c ? esc(c.label) : "-"}</span>` : "",
    on("count") && !it.virtual ? `<span>จำนวน/สแตค</span><span>${it.count} / ${it.max}</span>` : "",
    on("weight") && !it.virtual ? `<span>น้ำหนัก</span><span>${it.weight} ต่อชิ้น (รวม ${it.weight * it.count})</span>` : "",
    on("cmds") ? `<span>คลิกขวา</span><span>${esc(cmds)}</span>` : "",
  ].join("");
  $("detail").innerHTML = `<div class="card">
    ${on("pic") ? `<div class="big">${pic(it)}</div>` : ""}
    ${on("name") ? `<h2>${esc(it.label)}</h2>` : ""}
    ${on("desc") && it.desc ? `<p class="desc">${esc(it.desc)}</p>` : ""}
    ${kv ? `<div class="hr"></div><div class="kv">${kv}</div>` : ""}
    ${on("hint") ? `<p class="hint">คลิกขวาที่ไอเท็มเพื่อใช้งาน${canDrag ? " · ลากเพื่อย้ายช่อง" : ""}</p>` : ""}
  </div>`;
}

// ข้อความแจ้งผลสั้น ๆ
let noteTimer = 0;
function note(text, ok = true) {
  const n = $("note");
  n.textContent = `${ok ? "✓" : "✗"} ${text}`;
  n.classList.toggle("bad", !ok);
  n.classList.add("show");
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => n.classList.remove("show"), 2600);
}

// ---------------------------------------------------------------------
// เมนูคลิกขวาไอเท็ม
// ---------------------------------------------------------------------
const ICON = {
  "ดื่ม": "M9 3h6M10 3v5L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3L14 8V3",
  "กิน": "M12 7c-3-2-8 0-7 6s4 8 7 7c3 1 6-1 7-7s-4-8-7-6zM12 7c0-2 1-3 3-4",
  "อ่าน": "M4 5h11a3 3 0 0 1 0 6H6a2 2 0 0 0 0 4h12M15 11v8a2 2 0 0 0 2 2",
  "ใช้": "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6",
};
const GIFT = `<rect x="3" y="9" width="18" height="12" rx="1"></rect><path d="M3 13h18M12 9v12M12 9c-2-4-7-4-6-1s6 1 6 1c2-4 7-4 6-1s-6 1-6 1"></path>`;
const STAR_O = `<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"></path>`;
const SORT = `<path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3"></path>`;
const BIN = `<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path>`;
const svg = (inner, color = "#f0d48a") => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
function iconFor(name) {
  const k = Object.keys(ICON).find((x) => String(name).startsWith(x));
  return `<path d="${ICON[k || "ใช้"]}"></path>`;
}

function showCtx(it, clientX, clientY) {
  ctxItem = it;
  const m = $("ctx");
  // v2.28.0 ของในกระเป๋าแยก: ย้ายกลับได้อย่างเดียว
  if (it.inSub) m.innerHTML = `<button data-c="storeOut">${svg(SORT)}<span>ย้ายกลับกระเป๋าหลัก…</span></button>`;
  else m.innerHTML = `
    ${data.subBag && !it.virtual && !it.bag ? `<button data-c="storeIn">${svg(SORT)}<span>ย้ายไป${esc(data.subBag.label)}…</span></button>` : ""}
    ${(it.cmds || []).map((c) => `<button data-cmd="${esc(c.key)}">${svg(iconFor(c.name))}<span>${esc(c.name)}</span></button>`).join("")}
    ${it.virtual ? "" : `<button data-c="give">${svg(GIFT)}<span>ให้…</span></button>`}
    <button data-c="fav">${svg(STAR_O)}<span>${it.fav ? "เอาออกจากไอเท็มโปรด" : "ไอเท็มโปรด"}</span></button>
    ${it.virtual ? "" : `${it.usable ? `<div class="hotrow"><span>ช่องลัด</span>${[0, 1, 2, 3, 4].map((i) => `<button data-hot="${i}" class="${it.hot === i ? "on" : ""}" title="${esc((data.hot && data.hot[i] && data.hot[i].key) || "")}">${i + 1}</button>`).join("")}${it.hot >= 0 ? `<button data-hot="-1" title="เอาออก">✕</button>` : ""}</div>` : ""}
    <div class="sep"></div>
    <button data-c="drop" class="danger">${svg(BIN, "#ffc2b0")}<span>ทิ้ง…</span></button>`}`;
  m.classList.add("show");
  // ตำแหน่งบนจอ (เมนูขนาดคงที่ ไม่ย่อตามกระเป๋า) ไม่ล้นขอบจอ
  const w = m.offsetWidth * ui, h = m.offsetHeight * ui;
  m.style.left = `${Math.max(8, Math.min(clientX + 8, window.innerWidth - w - 8))}px`;
  m.style.top = `${Math.max(8, Math.min(clientY + 8, window.innerHeight - h - 8))}px`;
}
function hideCtx() { $("ctx").classList.remove("show"); ctxItem = null; }

document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (dlgState) return;
  const pill = e.target.closest("[data-money]");
  if (pill && data) { hideCtx(); return openGive({ kind: "money", cur: pill.dataset.money }); }
  const si = e.target.closest("#sub .cell[data-sitem]");
  if (si && data) { const x = subItem(si.dataset.sitem); if (x) return showCtx({ ...x, inSub: true }, e.clientX, e.clientY); }
  const s = e.target.closest(".cell[data-item]");
  if (!s || !data) return hideCtx();
  const it = data.items.find((x) => x.id === s.dataset.item);
  if (!it) return hideCtx();
  selId = it.id;
  markSel();
  renderDetail();
  showCtx(it, e.clientX, e.clientY);
});

// ---------------------------------------------------------------------
// หน้าต่าง: ให้เงิน / ให้ของ (เลือกคนก่อน แล้วค่อยใส่จำนวน) · ทิ้ง · แจ้งเตือน
// ---------------------------------------------------------------------
function curName(cur) { return cur === "g" ? (data.galleonName || "เกลเลียน") : data.currency; }
function haveOf(st) {
  if (st.kind === "money") return st.cur === "g" ? (data.galleon || 0) : (data.money || 0);
  if (st.kind === "store" && st.dir === "out") { const it = subItem(st.itemId); return it ? it.count : 0; }
  const it = data.items.find((x) => x.id === st.itemId);
  return it ? it.count : 0;
}
function openGive(st) {
  dlgState = { ...st, step: "who", list: null, rangeM: data.moneyRangeM, target: null, amt: "", err: "" };
  PK.send("pk:nearby", { kind: st.kind });
  drawDlg();
}
PK.on("pk:nearby", (d) => {
  if (!d || !dlgState || dlgState.kind !== d.kind || dlgState.step !== "who") return;
  dlgState.list = d.list || [];
  dlgState.rangeM = d.rangeM;
  drawDlg();
});
function closeDlg() { dlgState = null; $("dlg").classList.remove("show"); }

function headHtml(st) {
  if (st.kind === "money") {
    const coin = st.cur === "g" ? "skin/galleon.png" : "skin/sickle.png";
    return `<div class="dh"><img src="${coin}" alt=""><b>ให้${esc(curName(st.cur))}</b><span class="have">มีอยู่ ${fmt(haveOf(st))} ${esc(curName(st.cur))}</span></div>`;
  }
  const it = data.items.find((x) => x.id === st.itemId) || { label: st.itemId };
  return `<div class="dh">${it.image ? `<img src="${esc(it.image)}" alt="">` : ""}<b>ให้${esc(it.label)}</b><span class="have">มีอยู่ ${fmt(haveOf(st))}</span></div>`;
}

function drawDlg() {
  const st = dlgState;
  if (!st) return closeDlg();
  let h = "";
  if (st.kind === "alert") {
    h = `<div class="dh"><b style="color:#ffd0c0">${esc(st.title)}</b></div><div>${esc(st.text)}</div>
      <div class="acts"><button data-d="close" class="ok">ตกลง</button></div>`;
  } else if (st.kind === "store") {   // v2.28.0
    const it = st.dir === "out" ? subItem(st.itemId) : data.items.find((x) => x.id === st.itemId);
    if (!it || !data.subBag || data.subBag.id !== st.bag) return closeDlg();
    h = `<div class="dh">${it.image ? `<img src="${esc(it.image)}" alt="">` : ""}<b>${st.dir === "out" ? "ย้ายกลับกระเป๋าหลัก" : `ย้ายไป${esc(data.subBag.label)}`}</b><span class="have">มีอยู่ ${it.count}</span></div>
      <div>${esc(it.label)}</div>
      <label class="amt"><span>จำนวน</span><input id="d-amt" inputmode="numeric" value="${esc(st.amt || "1")}"></label>
      <div class="quick"><button data-add="1">+1</button><button data-all="1">ทั้งหมด</button></div>
      <p class="err">${esc(st.err)}</p>
      <div class="acts"><button data-d="close">ยกเลิก</button><button data-d="storeOk" class="ok">ย้าย</button></div>`;
  } else if (st.kind === "drop") {
    const it = data.items.find((x) => x.id === st.itemId);
    if (!it) return closeDlg();
    h = `<div class="dh">${it.image ? `<img src="${esc(it.image)}" alt="">` : ""}<b>ทิ้ง${esc(it.label)}?</b><span class="have">มีอยู่ ${it.count}</span></div>
      <label class="amt"><span>จำนวน</span><input id="d-amt" inputmode="numeric" value="${esc(st.amt || "1")}"></label>
      <div class="quick"><button data-all="1">สูงสุด</button></div>
      <p class="warn">ของที่ทิ้งจะหายไปถาวร ไม่สามารถเก็บคืนได้</p>
      <p class="err">${esc(st.err)}</p>
      <div class="acts"><button data-d="close">ยกเลิก</button><button data-d="dropOk" class="bad">ยืนยันทิ้ง</button></div>`;
  } else if (st.step === "who") {
    const list = st.list;
    h = `${headHtml(st)}
      <div class="sub"><span>เลือกผู้รับ</span><small>คนที่ยืนห่างไม่เกิน ${esc(st.rangeM)} เมตร</small><button class="link" data-d="refresh">รีเฟรช</button></div>
      ${list === null ? `<div class="none">กำลังหาคนที่ยืนใกล้…</div>`
        : list.length ? `<div class="who">${list.map((u) => `<button data-sid="${u.sid}"><b>ID ${u.sid}</b></button>`).join("")}</div>`
        : `<div class="none">ไม่มีผู้เล่นยืนใกล้คุณในระยะ ${esc(st.rangeM)} เมตร</div>`}
      <div class="acts"><button data-d="close">ยกเลิก</button></div>`;
  } else {
    const have = haveOf(st);
    const quick = (st.kind === "money" ? [10, 100, 1000] : [1, 5, 10]).filter((n) => n <= have);
    h = `${headHtml(st)}
      <div class="to"><span style="color:#f0d9b0">ให้กับ</span><b>ID ${st.target.sid}</b><button class="link" data-d="back">เปลี่ยนคน</button></div>
      <label class="amt"><span>จำนวน</span><input id="d-amt" inputmode="numeric" placeholder="0" value="${esc(st.amt)}"></label>
      <div class="quick">${quick.map((n) => `<button data-add="${n}">+${fmt(n)}</button>`).join("")}<button data-all="1">ทั้งหมด</button></div>
      <p class="err">${esc(st.err)}</p>
      <div class="acts"><button data-d="close">ยกเลิก</button><button data-d="giveOk" class="ok">ให้</button></div>`;
  }
  $("dlg-box").innerHTML = h;
  $("dlg").classList.add("show");
  const inp = $("d-amt");
  if (inp) {
    inp.focus();
    inp.addEventListener("input", () => { inp.value = inp.value.replace(/[^0-9]/g, ""); st.amt = inp.value; });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") $("dlg-box").querySelector(".ok, .bad")?.click(); });
  }
}

$("dlg").addEventListener("click", (e) => {
  const st = dlgState;
  if (!st) return;
  if (e.target === $("dlg")) return closeDlg();
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.sid) {
    const u = (st.list || []).find((x) => String(x.sid) === b.dataset.sid);
    if (u) { st.target = u; st.step = "amt"; st.amt = ""; st.err = ""; drawDlg(); }
    return;
  }
  if (b.dataset.add) { st.amt = String(Math.min(haveOf(st), (Number(st.amt) || 0) + Number(b.dataset.add))); st.err = ""; return drawDlg(); }
  if (b.dataset.all) { st.amt = String(haveOf(st)); st.err = ""; return drawDlg(); }
  switch (b.dataset.d) {
    case "close": return closeDlg();
    case "refresh": st.list = null; drawDlg(); return PK.send("pk:nearby", { kind: st.kind });
    case "back": st.step = "who"; st.target = null; st.list = null; drawDlg(); return PK.send("pk:nearby", { kind: st.kind });
    case "storeOk": {
      const n = Number(st.amt) || 0, have = haveOf(st);
      if (n < 1) { st.err = "ใส่จำนวนอย่างน้อย 1"; return drawDlg(); }
      if (n > have) { st.err = `มีอยู่แค่ ${have}`; return drawDlg(); }
      PK.send("pk:store", { bag: st.bag, itemId: st.itemId, qty: n, dir: st.dir });
      return closeDlg();
    }
    case "dropOk": {
      const n = Number(st.amt) || 0, have = haveOf(st);
      if (n < 1) { st.err = "ใส่จำนวนอย่างน้อย 1"; return drawDlg(); }
      if (n > have) { st.err = `มีอยู่แค่ ${have}`; return drawDlg(); }
      PK.send("pk:drop", { itemId: st.itemId, qty: n });
      return closeDlg();
    }
    case "giveOk": {
      const n = Number(st.amt) || 0, have = haveOf(st);
      if (n < 1) { st.err = "ใส่จำนวนอย่างน้อย 1"; return drawDlg(); }
      if (n > have) { st.err = st.kind === "money" ? `${curName(st.cur)}ไม่พอ มีอยู่ ${fmt(have)}` : `มีอยู่แค่ ${have}`; return drawDlg(); }
      if (st.kind === "money") PK.send("pk:giveMoney", { cur: st.cur, sid: st.target.sid, amount: n });
      else PK.send("pk:give", { itemId: st.itemId, sid: st.target.sid, qty: n });
      return closeDlg();
    }
    default:
  }
});

PK.on("pk:alert", (d) => {
  if (!d) return;
  dlgState = { kind: "alert", title: d.title, text: d.text };
  drawDlg();
});

// ---------------------------------------------------------------------
// คลิก / ชี้
// ---------------------------------------------------------------------
function markSel() { document.querySelectorAll(".cell[data-item]").forEach((x) => x.classList.toggle("sel", x.dataset.item === selId)); }

document.addEventListener("click", (e) => {
  const c = e.target.closest("#ctx button");
  if (c && ctxItem) {
    const it = ctxItem;
    hideCtx();
    if (c.dataset.cmd) return PK.send("pk:use", { itemId: it.id, cmd: c.dataset.cmd });
    if (c.dataset.hot !== undefined) return PK.send("pk:hot", { itemId: it.id, slot: Number(c.dataset.hot) }); // v2.6.0 ใส่ / เอาออกจากช่องลัด
    if (c.dataset.c === "storeIn") return askStore(it.id, "in");     // v2.28.0
    if (c.dataset.c === "storeOut") return askStore(it.id, "out");
    if (c.dataset.c === "fav") return PK.send("pk:fav", { itemId: it.id });
    if (c.dataset.c === "autosort") return PK.send("pk:move", { reset: true });
    if (c.dataset.c === "give") return openGive({ kind: "item", itemId: it.id });
    if (c.dataset.c === "drop") { dlgState = { kind: "drop", itemId: it.id, amt: "1", err: "" }; return drawDlg(); }
    return;
  }
  if (!e.target.closest("#ctx")) hideCtx();
  const t = e.target.closest("[data-cat]");
  if (t) { cat = t.dataset.cat; render(); return; }
  const s = e.target.closest(".cell[data-item]");
  if (s && !justDragged) { selId = s.dataset.item; markSel(); renderDetail(); }
  justDragged = false;
});
document.addEventListener("mouseover", (e) => {
  if (dlgState || drag || $("ctx").classList.contains("show")) return;
  const s = e.target.closest(".cell[data-item]");
  if (s && data && s.dataset.item !== selId) { selId = s.dataset.item; markSel(); renderDetail(); }
});

// ---------------------------------------------------------------------
PK.on("pk:boot", (d) => {
  openAnim = !(d && d.openAnim === false);
  if (d && d.pos && typeof d.pos.x === "number") bootPos = d.pos;
});
PK.on("pk:data", (d) => {
  data = d;
  if (selId && !data.items.some((x) => x.id === selId)) selId = "";
  if (dlgState && dlgState.kind === "item" && !data.items.some((x) => x.id === dlgState.itemId)) closeDlg();
  if (dlgState && dlgState.kind === "store" && (!data.subBag || data.subBag.id !== dlgState.bag)) closeDlg();
  if (firstOpen) pos = startPos();
  // v1.7.3: เลือกแบบตัวอักษร (หัวข้อ/เนื้อหา) ของกรอบรายละเอียดและเมนู
  const L = data.look || {}, F = (v) => (v === "sarabun" ? "var(--sans)" : "var(--serif)");
  const R = document.documentElement.style;
  R.setProperty("--dhead", F(L.dHead)); R.setProperty("--dbody", F(L.dBody || "sarabun"));
  R.setProperty("--mhead", F(L.mHead)); R.setProperty("--mbody", F(L.mBody));
  layout();
  if (firstOpen) {
    firstOpen = false;
    $("win").classList.remove("wait");   // โชว์หลังรู้ตำแหน่งแล้ว (กันกระเป๋ากระโดด)
    if (openAnim) { $("win").classList.add("anim"); $("grid").classList.add("anim"); setTimeout(() => $("grid").classList.remove("anim"), 900); }
  }
  render();
  if (dlgState && dlgState.kind !== "alert") drawDlg();
});
PK.on("pk:msg", (d) => d && note(d.msg, d.ok !== false));
layout();
PK.ready();

// v2.8.0 ปุ่ม 🧹 จัดกระเป๋า: เรียงใหม่ทั้งหมด (ล้างช่องที่ลากจัดไว้)
$("sortbtn").addEventListener("click", () => { hideCtx(); PK.send("pk:move", { reset: true }); note("จัดกระเป๋าแล้ว"); });
