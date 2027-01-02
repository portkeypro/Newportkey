// =====================================================================
// SIXSKI_Admin หน้าเมนู v1.9.1 — แผงดำมุมมน · เมนูซ้ายแก้ได้ (Head) · หน้าปุ่มลัด
// ส่งคำสั่ง: callEvent("sixski:action", JSON) · รับ: ui:boot / ui:perms / ui:state / ui:playersList / ui:ranks / ui:data / ui:clock / ui:pos / ui:toast / ui:menu / ui:tags
// =====================================================================
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pad = (n) => String(n).padStart(2, "0");
let emitCount = 0;   // v1.11.8 ใช้แยกช่องที่กดแล้วส่งคำสั่งทันที (สวิตช์) ออกจากช่องที่รอกดบันทึก
function emit(action, extra = {}) { emitCount++; if (typeof callEvent === "function") callEvent("sixski:action", JSON.stringify({ action, ...extra })); }
function onEvent(name, fn) {
  window.addEventListener(name, (e) => { let d = e.detail; if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* ข้อความ */ } } fn(d); });
}

// ---------------------------------------------------------------------
// สถานะ
// ---------------------------------------------------------------------
const S = {
  perms: {}, head: false, rank: null, lv: 99, me: { name: "-", id: "" }, state: {}, players: [], bansCount: 0,
  clock: null, clockAt: 0, openKey: "home", tags: { show: true, mine: true, mode: "all" },
  page: "dash", back: [],
  settings: null, bans: null, security: null, dash: null, plAll: null,
  ranks: { head: { id: "head", name: "Head_Admin", color: "#b8860b" }, colors: [], ranks: [], topics: [], members: [], players: [] },
  menu: { items: [], shortcuts: {} },
  selRank: null, editColor: null, renaming: null, rankTab: "ranks",
  warpTarget: "",
  menuDraft: null, menuRen: null, scEdit: null, // ร่างที่ Head กำลังแก้
  needsCfg: null, hudCfg: null,
  viewAs: null, real: null, // v1.6.0 ดูในมุมมองยศ (ดูอย่างเดียว)
  navQ: "", fold: new Set(), permQ: "", selMember: null, // v1.12.0 ค้นหาเมนู · กลุ่มที่หุบ · ค้นหาสิทธิ์ · สิทธิ์รายคน (acc)
  exts: {}, // v1.9.1 หน้าเสริมจาก resource อื่น: id -> { script, style }
};
const can = (k) => S.head || S.perms[k] === true;
const canAny = (...ks) => ks.some(can);

// หน้าในตัว: ชื่อเริ่มต้น + เงื่อนไขสิทธิ์
const PAGES = {
  // v1.34.0 dash = Head_Admin + ยศ Admin · คนอื่น (Helper) เห็นหน้าผู้เล่นแค่ 6 คำสั่ง
  dash: { show: () => can("dash") },
  players: { show: () => can("dash") || canAny("heal", "revive", "kick", "warn", "goto", "bring"), badge: () => [S.players.length, ""] },
  warp: { show: () => can("warp") },
  announce: { show: () => can("announce") },
  bans: { show: () => can("dash") && canAny("ban", "warn"), badge: () => [S.bansCount, "r"] },
  settings: { show: () => canAny("time", "weather", "season", "tags", "voices") },
  needscfg: { show: () => can("needsCfg") },
  security: { show: () => can("security") }, // v1.10.0
  ranks: { show: () => S.head },
  props: { show: () => !!S.exts.props },
  fit: { show: () => !!(S.exts.dorm || S.exts.clothes) },
};
const DEFAULT_MENU = [["dash", "แดชบอร์ด"], ["#mg1", "ผู้เล่น"], ["players", "ผู้เล่น"], ["warp", "สถานที่"], ["announce", "ประกาศ"], ["bans", "รายชื่อแบน"], ["needscfg", "สถานะตัวละคร"], ["#mg5", "โลกในเกม"], ["settings", "ตั้งค่าเซิร์ฟ"], ["props", "พร็อพ"], ["#mg6", "ดูแลระบบ"], ["ranks", "จัดการยศ"], ["security", "ความปลอดภัย"]]
  .map(([id, name]) => (id.startsWith("#") ? { id: id.slice(1), kind: "group", name } : { id, kind: "page", page: id, name, ranks: [] }));
const menuItems = () => (S.menu.items && S.menu.items.length ? S.menu.items : DEFAULT_MENU);
const pageKey = (i) => (i.kind === "short" ? "sc:" + i.id : i.page);
function itemVisible(i) {
  if (i.kind === "group") return false;
  if (i.hidden && !S.head) return false;
  if (i.hidden && S.head && i.page !== "ranks") return false;
  if (i.kind === "short") return true;
  const p = PAGES[i.page] || (S.exts[i.page] ? { show: () => true } : null); return !!(p && p.show());
}
function pageName(key) {
  const i = menuItems().find((x) => pageKey(x) === key);
  return i ? i.name : "";
}
function visiblePage(key) { const i = menuItems().find((x) => pageKey(x) === key); return !!(i && itemVisible(i)); }
function firstPage() { const i = menuItems().find(itemVisible); return i ? pageKey(i) : "none"; }

// v1.12.0 ช่องค้นหาเมนู (S.navQ) + หัวข้อกลุ่มกดหุบได้ (S.fold · จำต่อบัญชี)
function renderNav() {
  const q = String(S.navQ || "").trim().toLowerCase();
  const hit = (i) => !q || String(i.name || "").toLowerCase().includes(q) || pageKey(i).toLowerCase().includes(q);
  const blocks = [{ g: null, list: [] }];
  for (const i of menuItems()) {
    if (i.kind === "group") blocks.push({ g: i, list: [] });
    else if (itemVisible(i) && hit(i)) blocks[blocks.length - 1].list.push(i);
  }
  const out = [];
  for (const blk of blocks) {
    if (!blk.list.length) continue;
    const shut = !q && blk.g && S.fold.has(blk.g.id);
    if (blk.g) out.push(`<div class="grp fold${shut ? " shut" : ""}" data-fold="${esc(blk.g.id)}" title="${shut ? "กดเพื่อกาง" : "กดเพื่อหุบ"}"><span class="ar">${shut ? "▸" : "▾"}</span><span class="gl">${esc(blk.g.name)}</span>${shut ? `<i class="gn">${blk.list.length}</i>` : ""}</div>`);
    for (const i of blk.list) {
      const key = pageKey(i);
      if (shut && S.page !== key) continue; // หน้าที่เปิดอยู่ยังโชว์แม้กลุ่มหุบ
      const b = i.kind === "page" && PAGES[i.page] && PAGES[i.page].badge ? PAGES[i.page].badge() : i.kind === "page" && S.exts[i.page] ? [S.exts[i.page].n, "r"] : null;
      out.push(`<div class="ni${S.page === key ? " on" : ""}" data-nav="${esc(key)}"><i class="bar"></i><span class="lbl">${esc(i.name)}</span>${i.kind === "short" ? `<i class="ty">ลัด</i>` : ""}${b && b[0] ? `<i class="bd ${b[1]}">${b[0]}</i>` : ""}<i class="ch">›</i></div>`);
    }
  }
  if (q && !out.length) out.push(`<div class="navempty">ไม่พบเมนู "${esc(S.navQ.trim())}"</div>`);
  $("nav").innerHTML = out.join("");
}

function go(key, noHistory) {
  if (!noHistory) S.want = null; // ผู้ใช้กดเปลี่ยนหน้าเอง
  if (!visiblePage(key)) key = firstPage();
  if (!noHistory && key !== S.page) S.back.push(S.page);
  if (S.back.length > 30) S.back.shift();
  S.page = key; S.scEdit = null;
  // v1.11.2 หน้าที่จะกลับไปตอนเปิดเมนู (S.want) รอจนเมนู/ระบบเสริมโหลดเสร็จ · หน้าแรกชั่วคราวไม่ถูกจำทับ
  if (S.want && key === S.want) S.want = null;
  if (!S.want) emit("page", { page: key });
  load(key); renderAll();
  $("content").scrollTop = 0;
}
function load(key) {
  const req = { bans: "bans", settings: "setGet", ranks: "rkGet", needscfg: "ndGet", security: "secGet" }[key];
  if (req) emit(req);
  if (["players", "warp", "dash", "give"].includes(key)) emit("refreshPlayers");
  if (key === "dash" || key === "players") pxLoad(key);
  if (key === "ranks") emit("mnGet");
  if (key === "needscfg") { emit("hdGet"); emit("lvtGet"); }
  if (S.exts[key]) emit("xGet", { ext: key, opts: EXT[key] && EXT[key].opts ? EXT[key].opts() : {} });
  if (EXT[key] && EXT[key].also) for (const id of EXT[key].also) if (S.exts[id]) SX.get(id);
}
$("nav").addEventListener("click", (e) => {
  const f = e.target.closest("[data-fold]");
  if (f) { const id = f.dataset.fold; if (S.fold.has(id)) S.fold.delete(id); else S.fold.add(id); emit("uiFold", { fold: [...S.fold] }); return renderNav(); }
  const el = e.target.closest("[data-nav]"); if (el) go(el.dataset.nav);
});
// v1.12.0 ค้นหาเมนู: พิมพ์ = กรอง · Enter = เปิดหน้าแรกที่เจอ · Esc = ล้างคำค้น (ช่องว่างอยู่แล้ว = ปิดเมนูตามเดิม)
$("nav-q").addEventListener("input", (e) => { S.navQ = e.target.value; renderNav(); });
$("nav-q").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); const el = $("nav").querySelector("[data-nav]"); if (el) go(el.dataset.nav); return; }
  if (e.key === "Escape" && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ""; S.navQ = ""; renderNav(); }
});
$("btn-back").addEventListener("click", () => { if (S.back.length) { S.want = null; go(S.back.pop(), true); } });
$("btn-close").addEventListener("click", () => emit("close"));
// ---------------------------------------------------------------------
// v1.9.2 ลากหน้าต่างเมนูด้วยเมาส์ (จับแถบบน / หัว ADMIN) · จำตำแหน่งต่อคน · ไม่หลุดจอ · ⟲ = ค่าเริ่มต้น
// v1.9.9 ลากมุมขวาล่าง = ปรับขนาด · − / + = ซูม 70–130% · ▁ = ย่อเก็บเหลือแถบหัว · จำทั้งหมดต่อคน
// ---------------------------------------------------------------------
const ZOOMS = [70, 80, 90, 100, 110, 120, 130];
const MIN_W = 640, MIN_H = 420;
let win = { x: null, y: null, w: null, h: null, zoom: 100, mini: false, dark: false }, winDrag = null, winSize = null;
const winZ = () => win.zoom / 100;
function applyWin() {
  const a = $("app"), moved = win.x != null, sized = win.w != null && !win.mini, z = winZ();
  a.classList.toggle("moved", moved);
  a.classList.toggle("sized", sized);
  a.classList.toggle("mini", !!win.mini);
  a.classList.toggle("custom", moved || sized || z !== 1 || !!win.mini);
  // v1.16.0 โหมดมืด (เฉพาะเมนูแอดมิน · สีอยู่ใน dark.css)
  if (win.dark) document.documentElement.dataset.dark = "1"; else delete document.documentElement.dataset.dark;
  $("btn-dark").setAttribute("aria-pressed", String(!!win.dark));
  $("btn-dark").title = win.dark ? "เปลี่ยนเป็นโหมดสว่าง" : "เปลี่ยนเป็นโหมดมืด";
  a.style.transform = z !== 1 ? `scale(${z})` : "";
  a.style.transformOrigin = moved ? "top left" : "center";
  if (sized) {
    // ไม่ให้ใหญ่เกินจอ (คิดรวมซูม)
    a.style.width = `${Math.max(MIN_W, Math.min(win.w, innerWidth / z))}px`;
    a.style.height = `${Math.max(MIN_H, Math.min(win.h, innerHeight / z))}px`;
  } else { a.style.width = ""; a.style.height = ""; }
  if (moved) {
    const maxX = Math.max(0, 100 - ((a.offsetWidth * z) / innerWidth) * 100), maxY = Math.max(0, 100 - ((a.offsetHeight * z) / innerHeight) * 100);
    win.x = Math.max(0, Math.min(maxX, win.x)); win.y = Math.max(0, Math.min(maxY, win.y));
    a.style.left = `${win.x}%`; a.style.top = `${win.y}%`;
  } else { a.style.left = ""; a.style.top = ""; }
  $("btn-mini").textContent = win.mini ? "▢" : "▁";
  $("btn-mini").title = win.mini ? `กด ${String(S.openKey || "home").toUpperCase()} เพื่อกางคืน` : "ย่อเก็บ (เหลือแถบหัว · ตัวละครเดินได้)";
  $("btn-zoom-out").disabled = win.zoom <= ZOOMS[0];
  $("btn-zoom-in").disabled = win.zoom >= ZOOMS[ZOOMS.length - 1];
  $("btn-zoom-out").title = `ซูมออก (ตอนนี้ ${win.zoom}%)`;
  $("btn-zoom-in").title = `ซูมเข้า (ตอนนี้ ${win.zoom}%)`;
}
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
function saveWin() { emit("uiPos", { x: r1(win.x), y: r1(win.y), w: win.w == null ? null : Math.round(win.w), h: win.h == null ? null : Math.round(win.h), zoom: win.zoom, mini: !!win.mini, dark: !!win.dark }); }
function loadWin(p) {
  p = p || {};
  const num = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
  win = { x: num(p.x), y: num(p.y), w: num(p.w), h: num(p.h), zoom: ZOOMS.includes(Number(p.zoom)) ? Number(p.zoom) : 100, mini: p.mini === true, dark: p.dark === true };
  if (win.x == null || win.y == null) win.x = win.y = null;
  if (win.w == null || win.h == null) win.w = win.h = null;
  applyWin();
}
// เปลี่ยนเป็นวางด้วยมุมซ้ายบน (ก่อนลาก / ปรับขนาด / ซูม) ให้หน้าต่างไม่กระโดด
function pinWin() {
  if (win.x != null) return;
  const r = $("app").getBoundingClientRect();
  win.x = (r.left / innerWidth) * 100; win.y = (r.top / innerHeight) * 100;
}
document.addEventListener("mousedown", (e) => {
  if (e.button !== 0) return;
  if (e.target.closest("#grip")) {
    pinWin(); applyWin();
    const a = $("app");
    winSize = { x0: e.clientX, y0: e.clientY, w0: a.offsetWidth, h0: a.offsetHeight };
    document.body.classList.add("sizing"); e.preventDefault(); return;
  }
  const h = e.target.closest(".hd, .brand");
  if (!h || e.target.closest("button, input, select, textarea, a")) return;
  pinWin(); applyWin();
  const r = $("app").getBoundingClientRect();
  winDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
  document.body.classList.add("dragging"); e.preventDefault();
});
document.addEventListener("mousemove", (e) => {
  if (winSize) {
    const z = winZ();
    win.w = Math.max(MIN_W, winSize.w0 + (e.clientX - winSize.x0) / z);
    win.h = Math.max(MIN_H, winSize.h0 + (e.clientY - winSize.y0) / z);
    applyWin(); return;
  }
  if (!winDrag) return;
  win.x = ((e.clientX - winDrag.dx) / innerWidth) * 100; win.y = ((e.clientY - winDrag.dy) / innerHeight) * 100;
  applyWin();
});
document.addEventListener("mouseup", () => {
  if (winSize) { winSize = null; document.body.classList.remove("sizing"); saveWin(); return; }
  if (!winDrag) return; winDrag = null; document.body.classList.remove("dragging");
  saveWin();
});
addEventListener("resize", () => applyWin());
function zoomStep(d) {
  const i = ZOOMS.indexOf(win.zoom), n = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? 3 : i) + d))];
  if (n === win.zoom) return;
  pinWin(); win.zoom = n; applyWin(); saveWin();
  toast(`ขนาดหน้าต่าง ${n}%`);
}
$("btn-zoom-out").addEventListener("click", () => zoomStep(-1));
$("btn-zoom-in").addEventListener("click", () => zoomStep(1));
// v1.11.3 ย่อแล้วตัวละครเดินได้ (เมนูปล่อยคีย์บอร์ด/เมาส์) · กดปุ่มเปิดเมนูเพื่อกางคืน
function setMiniWin(on) {
  win.mini = !!on; applyWin(); saveWin();
  emit("mini", { on: win.mini });
  if (win.mini) toast(`ย่อแล้ว · เดินได้ · กด ${String(S.openKey || "home").toUpperCase()} เพื่อกางคืน`);
}
$("btn-mini").addEventListener("click", () => setMiniWin(!win.mini));
onEvent("ui:unmini", () => { if (win.mini) { win.mini = false; applyWin(); saveWin(); } });
$("btn-center").addEventListener("click", () => { const dark = !!win.dark; loadWin({ dark }); emit("uiPos", { reset: true, dark }); }); // คืนขนาดและตำแหน่ง ไม่เปลี่ยนโหมดสี
$("btn-dark").addEventListener("click", () => { win.dark = !win.dark; applyWin(); saveWin(); });

// v1.12.2 กล่องที่เลื่อนได้ในหน้า (เช่น รูปจากเว็บ รายการไอเท็ม) จำตำแหน่งเลื่อนไว้ตอนหน้าวาดใหม่ · ทุกหน้า รวมหน้าจาก resource อื่น
let lastDrawn = "";
const scrollKey = (el) => el.id || (typeof el.className === "string" ? el.className : "") || el.tagName;
function saveInnerScroll(c) {
  const out = [], seen = {};
  for (const el of c.querySelectorAll("*")) { const k = scrollKey(el); seen[k] = (seen[k] || 0) + 1; if (el.scrollTop > 0 || el.scrollLeft > 0) out.push([k + "#" + seen[k], el.scrollTop, el.scrollLeft]); }
  return out;
}
function restoreInnerScroll(c, list) {
  if (!list.length) return;
  const want = new Map(list.map(([k, t, l]) => [k, [t, l]])), seen = {};
  for (const el of c.querySelectorAll("*")) { const k = scrollKey(el); seen[k] = (seen[k] || 0) + 1; const w = want.get(k + "#" + seen[k]); if (w) { el.scrollTop = w[0]; el.scrollLeft = w[1]; } }
}
function renderAll() {
  renderNav();
  $("page-title").textContent = pageName(S.page) || "";
  $("btn-back").disabled = !S.back.length;
  const c = $("content");
  const keep = {};
  c.querySelectorAll("input[id],textarea[id]").forEach((el) => { if (el.dataset.keep !== "no") keep[el.id] = el.value; });
  const active = document.activeElement && c.contains(document.activeElement) ? document.activeElement.id : null;
  const scroll = c.scrollTop;
  const samePage = lastDrawn === S.page;
  const inner = samePage ? saveInnerScroll(c) : [];
  const fn = S.page.startsWith("sc:") ? () => RENDER.shortcut(S.page.slice(3)) : EXT[S.page] ? () => EXT[S.page].render() : S.exts[S.page] ? () => `<div class="empty">กำลังโหลด…</div>` : RENDER[S.page] || RENDER.none;
  c.innerHTML = fn();
  for (const [id, v] of Object.entries(keep)) { const el = $(id); if (el && el.dataset.keep !== "no") el.value = v; }
  if (active && $(active)) $(active).focus();
  try { restoreCaret(); } catch { /* โหลดยังไม่ครบ */ }
  c.scrollTop = scroll;
  restoreInnerScroll(c, inner);
  // หน้าจาก resource อื่นวาดเนื้อหาต่อทีหลัง (setTimeout) ตั้งตำแหน่งซ้ำอีกรอบ
  if (inner.length) setTimeout(() => { if (lastDrawn === S.page) restoreInnerScroll(c, inner); }, 0);
  lastDrawn = S.page;
  if (S.page === "ranks") applyPermFilter();
  tickClock();
}

// ---------------------------------------------------------------------
// 🧩 หน้าเสริม (v1.9.1): resource อื่นส่งสคริปต์มาวาดหน้าเอง ผ่าน window.SX.registerPage
// ---------------------------------------------------------------------
// แดชบอร์ด ใช้ข้อมูลของ Portkey_creator (สลับชาย / หญิง)
const uses = (id) => { if (S.page === "dash") return id === "pkcreator"; const x = EXT[S.page]; return !!(x && x.also && x.also.includes(id)); };
const EXT = {};          // id -> { render(), click(e)→true ถ้าจัดการแล้ว, input(e), change(e), keydown(e), data(d)→true = วาดใหม่, opts() }
const extLoaded = {};    // url -> true
function loadAsset(url, css) {
  if (!url || extLoaded[url]) return;
  extLoaded[url] = true;
  const el = document.createElement(css ? "link" : "script");
  if (css) { el.rel = "stylesheet"; el.href = url; } else { el.src = url; el.onerror = () => toast(`โหลดหน้าเสริมไม่ได้: ${url}`, false); }
  document.head.appendChild(el);
}
function setExts(list) {
  S.exts = {};
  for (const x of Array.isArray(list) ? list : []) { if (!x || !x.id) continue; S.exts[x.id] = x; loadAsset(x.style, true); loadAsset(x.script, false); }
}
window.SX = {
  get S() { return S; }, $, esc, emit, row: (...a) => row(...a), sw: (...a) => sw(...a), toast, pickList, askText, openSheet, closeSheet, renderAll, go, can, canAny,
  sub: (s) => nmSub(s), // v1.21.0 บรรทัดสองใต้ชื่อผู้เล่น (ชื่อ Discord)
  act: (id, type, data) => emit("xAct", { ext: id, t: type, data: data || {} }),
  get: (id) => emit("xGet", { ext: id, opts: EXT[id] && EXT[id].opts ? EXT[id].opts() : {} }),
  openKey: () => S.openKey,
  // v1.14.0 ปุ่มลัดไปหน้าอื่น: links([["shop", "🏪 ไปหน้าร้านค้า"]]) · หน้าที่ไม่มีสิทธิ์เห็น ไม่แสดง
  links(list) { const l = list.filter(([page]) => visiblePage(page)); return l.length ? `<div class="pl-links">${l.map(([page, label]) => `<button class="btn sm" data-nav-go="${esc(page)}">${esc(label)} ›</button>`).join("")}</div>` : ""; },
  sees: (page) => visiblePage(page),
  fit: {}, // หน้า ชุดนักเรียน: Portkey_Dormitory / Portkey_Clothes ใส่ส่วนของตัวเองไว้ตรงนี้ (ดู people.js)
  // also: หน้านี้ใช้ข้อมูลของหน้าเสริมอื่นด้วย เช่น ร้านค้า ใช้ของ ตกปลา / สัตว์เลี้ยง (อ่านจาก S.extData · วาดใหม่ให้เองเมื่อข้อมูลมา)
  registerPage(id, def) { EXT[id] = def || {}; if (S.page === id || uses(id)) { load(S.page); renderAll(); } else renderNav(); },
};
for (const ev of ["click", "input", "change", "keydown"]) {
  // ฟังก่อนตัวจัดการปกติ (แต่หลังกันคลิกตอนดูมุมมองยศ)
  document.addEventListener(ev, (e) => {
    const x = EXT[S.page];
    if (!x || !x[ev] || !$("content").contains(e.target) || S.viewAs) return;
    try { if (x[ev](e) === true) e.stopImmediatePropagation(); } catch (err) { console.error(err); }
  }, true);
}

// ---------------------------------------------------------------------
// ตัวช่วยวาด
// ---------------------------------------------------------------------
const row = (attrs, icon, a, b, right, click = true) => `<div class="rw${click ? " click" : ""}" ${attrs}>${icon || ""}<div class="t"><div class="a">${a}</div>${b ? `<div class="b">${b}</div>` : ""}</div>${right == null ? "" : right}</div>`;
const nmSub = (s) => (s ? `<small class="nm-sub">${esc(s)}</small>` : "");
const oneLine = (p) => `[${p.id}] ${p.nickname}${p.sub ? ` · ${p.sub}` : ""}`; // ช่องเลือกที่มีบรรทัดเดียว
const sw = (on, attrs, dis) => `<button class="sw${on ? " on" : ""}" ${attrs} ${dis ? "disabled" : ""}></button>`;
const rankTag = (name, color) => (name ? `<span class="tag" style="background:${esc(color || "#3a3a3f")}">${esc(name)}</span>` : "");
const av = (name, color) => `<span class="av" style="background:${esc(color || "#3a3a3f")}">${esc(String(name || "?").slice(0, 1).toUpperCase())}</span>`;
function nowClock() {
  const c = S.clock; if (!c) return null;
  const t = (c.h * 60 + c.m + (c.s || 0) / 60 + ((Date.now() - S.clockAt) / 1000) * (c.frozen ? 0 : c.scale || 0)) % 1440;
  return { h: Math.floor(t / 60), m: Math.floor(t % 60) };
}
const clockIcon = (h) => (h >= 5 && h < 7 ? "🌅" : h >= 7 && h < 17 ? "☀️" : h >= 17 && h < 19 ? "🌇" : "🌙");
const clockText = () => { const n = nowClock(); return n ? `${pad(n.h)}:${pad(n.m)}` : "--:--"; };
function tickClock() {
  const c = S.clock;
  $("top-clock").textContent = c ? `${clockIcon((nowClock() || {}).h || 0)} ${clockText()}${c.weatherLabel ? " · " + c.weatherLabel : ""}` : "";
  document.querySelectorAll("[data-live-clock]").forEach((el) => { el.textContent = clockText(); });
}
setInterval(tickClock, 1000);
function fmtAt(t) { const d = new Date(t); const same = new Date().toDateString() === d.toDateString(); return `${same ? "" : `${d.getDate()}/${d.getMonth() + 1} `}${pad(d.getHours())}:${pad(d.getMinutes())}`; }

// ---------------------------------------------------------------------
// หน้าต่างเลือก / ถาม / แจ้งเตือน
// ---------------------------------------------------------------------
let sheetFn = null;
const win2Off = () => { const w = $("adm-pl-win2"); if (w) w.remove(); }; // หน้าต่างที่สองของ ให้ไอเท็ม (players.js)
function openSheet(html, fn) { win2Off(); $("sheet-box").className = "box"; $("sheet-box").innerHTML = html; sheetFn = fn || null; $("sheet").classList.remove("hidden"); const f = $("sheet-box").querySelector("input,textarea"); if (f) f.focus(); }
function closeSheet() { win2Off(); $("sheet").classList.add("hidden"); sheetFn = null; }
$("sheet").addEventListener("click", (e) => {
  if (e.target.id === "sheet" || e.target.closest("[data-cancel]")) return closeSheet();
  const el = e.target.closest("[data-pick],[data-ok]");
  if (!el || !sheetFn) return;
  const f = sheetFn;
  if (f(el.dataset.pick !== undefined ? el.dataset.pick : null, el) !== false) closeSheet();
});
$("sheet").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); const ok = $("sheet-box").querySelector("[data-ok]"); if (ok) ok.click(); } });
function pickList(title, options, current, fn) {
  openSheet(`<h4>${esc(title)}</h4>` + options.map(([v, label, sub]) => `<div class="op" data-pick="${esc(v)}"><div>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ""}</div>${String(v) === String(current) ? '<span class="ck">✓</span>' : ""}</div>`).join(""), (v) => (v == null ? false : fn(v)));
}
function askText(title, text, placeholder, fn, opts = {}) {
  openSheet(`<h4>${esc(title)}</h4>${text ? `<p>${esc(text)}</p>` : ""}${placeholder != null ? `<input id="ask-in" class="in" data-keep="no" placeholder="${esc(placeholder)}" value="${esc(opts.value || "")}" maxlength="${opts.max || 200}" />` : ""}${opts.check ? `<label class="askchk" style="display:flex;gap:8px;align-items:center;margin:10px 2px 0;font-size:13px;cursor:pointer"><input type="checkbox" id="${esc(opts.check.id)}" />${esc(opts.check.label)}</label>` : ""}<div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn ${opts.danger ? "d" : "p"}" data-ok>${esc(opts.ok || "ตกลง")}</button></div>`,
    () => fn(placeholder != null ? $("ask-in").value.trim() : ""));
}
let toastTimer = null;
function toast(msg, ok = true) { const t = $("toast"); t.textContent = msg; t.classList.toggle("bad", !ok); t.classList.remove("hidden"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 3200); }

// ---------------------------------------------------------------------
// หน้าต่าง ๆ
// ---------------------------------------------------------------------
const DATA_IN = {}; // ข้อมูลจากเซิร์ฟที่หน้าอื่นรับเอง: kind -> fn(data) (ดู players.js)
const RENDER = {
  warp() {
    const w = S.players.find((x) => String(x.id) === String(S.warpTarget));
    return `<div class="sec">วาร์ปไปพิกัด · วางลงพื้นให้อัตโนมัติ</div>
      ${!can("dash") ? "" : row('data-warp-who="1"', "", "ใครจะวาร์ป", "ตัวเอง หรือผู้เล่นคนอื่น", `<span class="v">${w ? `[${esc(w.id)}] ${esc(w.nickname)}${nmSub(w.sub)}` : "ตัวเอง"}</span><span class="ch">›</span>`)}
      ${row("", "", "พิกัด", "วางแบบ 367110, -461423, -77 หรือ X=.. Y=.. Z=..", `<input id="warp-input" class="in" style="width:230px" placeholder="x, y, z" autocomplete="off" spellcheck="false" />`, false)}
      <div style="display:flex;justify-content:flex-end;gap:7px;padding:4px 10px"><button class="btn" data-do="getPos">📍 ใช้ตำแหน่งตอนนี้</button><button class="btn p" data-do="warpGo">✈ วาร์ป</button></div>`;
  },

  announce() {
    return `<div class="sec">ส่งเข้าแชตทุกคน + แจ้งเตือนบนจอ</div>
      <div style="padding:2px 8px"><textarea id="announce-input" class="in" rows="5" maxlength="300" placeholder="พิมพ์ข้อความประกาศ..."></textarea>
      <div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="btn p" data-do="announce">📢 ส่งประกาศ</button></div></div>`;
  },

  settings() {
    const s = S.settings;
    if (!s) return `<div class="empty">กำลังโหลด…</div>`;
    const c = S.clock || s;
    const tagTxt = { all: "ทุกคนเห็น", admins: "เฉพาะแอดมินเห็น", off: "ปิด" }[s.tags] || "ทุกคนเห็น";
    const out = [];
    if (can("time")) out.push(`<div class="sec">เวลาในเกม · มีผลทุกคน · เปลี่ยนเงียบ ๆ · จำไว้หลังรีสตาร์ท</div>`,
      row('data-set="time"', "", "เวลา", `ตั้งเวลาในเกมให้ทุกคน${c.frozen ? " · หยุดอยู่" : ""}`, `<span class="v" data-live-clock>${clockText()}</span><span class="ch">›</span>`),
      row('data-set="day"', "", "ความยาว 1 วันในเกม", "เทียบกับเวลาจริง ยิ่งยาวเวลายิ่งเดินช้า", `<span class="v">${esc(c.day || "-")}</span><span class="ch">›</span>`),
      row("", "", "หยุดเวลา", "ค้างไว้ที่เดิมจนกว่าจะปิด", sw(c.frozen, 'data-freeze="1"'), false));
    if (can("weather") || can("season")) out.push(`<div class="sec">สภาพแวดล้อม</div>`);
    if (can("weather")) out.push(row('data-set="weather"', "", "สภาพอากาศ", `ชื่อในเกมตอนนี้: ${esc(c.weather || "-")}`, `<span class="v">${s.wx && s.wx.auto ? "🎲 สุ่ม · " : ""}${esc(c.weatherLabel || "-")}</span><span class="ch">›</span>`));
    if (can("weather") && s.wx && s.wx.auto) out.push(row('data-set="wxmins"', "", "อากาศเปลี่ยนทุก", "เวลาจริง บวกลบเล็กน้อย · สุ่มตามฤดู", `<span class="v">${s.wx.mins} นาที</span><span class="ch">›</span>`));
    if (can("season")) out.push(row('data-set="season"', "", "ฤดู", "ต้นไม้ หิมะ และบรรยากาศ", `<span class="v">${esc(c.season == null ? "ตามเกม" : (s.seasons || [])[c.season] || "-")}</span><span class="ch">›</span>`));
    out.push(`<div class="sec">ป้ายบนหัว [ID] ชื่อ · สีตามยศ + แถบเลือด</div>`);
    if (can("tags")) out.push(row('data-set="tags"', "", "ใครเห็นป้าย", "ทั้งเซิร์ฟ", `<span class="v">${tagTxt}</span><span class="ch">›</span>`));
    if (can("voices")) out.push(`<div class="sec">เสียงพูดและซับของเกม · มีผลทุกคนทันที · จำไว้หลังรีสตาร์ท</div>`,
      ...[["floo", "เตาผงฟลู", "เสียงผู้หญิงที่พูดตรงเตา"], ["world", "NPC ของเกม", "ชาวบ้าน นักเรียน คนขายของ ผี และรูปภาพ"], ["characters", "NPC ที่เราวางเอง", "เช่น คนขายของในร้าน"], ["npcs", "ศัตรู", "เสียงพูดและเสียงร้องตอนสู้"]]
        .map(([k, a, b]) => row("", "", a, b, sw(!!(s.voices || {})[k], `data-voice="${k}"`), false)));
    out.push(`<div class="sec">หน้าจอผู้เล่น</div>`, row("", "", "นาฬิกามุมขวาบน", "เวลาในเกม + สภาพอากาศ ไม่มีพื้นหลัง", `<span class="v">แสดงตลอด</span>`, false));
    return out.join("");
  },

  // v1.10.0 ส่ง log ไป Discord + ระบบเฝ้าระวังโกง
  security() {
    const x = S.security;
    if (!x) return `<div class="empty">กำลังโหลด…</div>`;
    const dc = x.discord, w = x.watch, st = dc.stat || {};
    const status = !dc.set ? "ยังไม่ได้ใส่ URL" : st.lastErr && st.lastErrAt > (st.lastOk || 0) ? `⚠️ ส่งไม่ได้: ${esc(st.lastErr)}` : st.lastOk ? `ส่งล่าสุด ${fmtAt(st.lastOk)} · ส่งแล้ว ${st.ok} ครั้ง` : "ยังไม่เคยส่ง";
    const out = [`<div class="sec h">💬 ส่ง log ไป Discord</div><div class="sec">Discord › ห้องที่ต้องการ › ⚙ แก้ไขห้อง › การเชื่อมต่อ › Webhooks › Webhook ใหม่ › คัดลอก URL แล้ววางที่นี่ · URL เก็บในเซิร์ฟ ไม่ขึ้น git</div>`,
      row('data-sec="url"', `<span class="ic">🔗</span>`, "URL ของ Webhook", dc.set ? esc(dc.url) : "กดเพื่อวาง URL", `<span class="v">${dc.set ? "เปลี่ยน" : "ใส่"}</span><span class="ch">›</span>`),
      row(dc.set ? 'data-sec="test"' : "", `<span class="ic">🧪</span>`, "ทดสอบส่ง", status, dc.set ? `<span class="v">ส่ง</span><span class="ch">›</span>` : "", !!dc.set),
      `<div class="sec">ส่งอะไรบ้าง</div>`];
    for (const [k, label] of Object.entries(dc.events || {})) out.push(row("", "", esc(label), "", sw(dc.on[k], `data-secon="${esc(k)}"`, !dc.set), false));
    if (dc.set) out.push(row('data-sec="clear"', `<span class="ic">🗑</span>`, "เลิกส่งไป Discord", "ลบ URL ออกจากเซิร์ฟ", `<span class="ch">›</span>`));
    out.push(`<div class="sec h">🛡 ระบบเฝ้าระวังโกง</div><div class="sec">จับคำสั่งที่ส่งมาจากเครื่องผู้เล่นแบบผิดปกติ เช่น ส่งถี่เกินคนกดได้ คนทั่วไปเรียกคำสั่งแอดมิน · ทุกครั้งเขียน console + ส่ง Discord · แอดมินถูกบันทึกแต่ไม่ถูกเตะ</div>`,
      row("", `<span class="ic">🛡</span>`, "เปิดระบบเฝ้าระวัง", "ปิด = ไม่นับ ไม่เตะ ไม่แจ้ง", sw(w.on, 'data-secw="on"'), false),
      row('data-sec="windowMin"', `<span class="ic">⏱</span>`, "นับคะแนนย้อนหลัง", "คะแนนเก่ากว่านี้ไม่นับ", `<span class="v">${w.windowMin} นาที</span><span class="ch">›</span>`),
      row('data-sec="kickAt"', `<span class="ic">👢</span>`, "เตะออกเมื่อคะแนนถึง", "0 = ไม่เตะ", `<span class="v">${w.kickAt || "ไม่เตะ"}</span><span class="ch">›</span>`),
      row('data-sec="banAt"', `<span class="ic">🚫</span>`, "แบนอัตโนมัติเมื่อคะแนนถึง", "0 = ไม่แบน (แนะนำ ให้แอดมินดู log แล้วแบนเอง)", `<span class="v">${w.banAt || "ไม่แบน"}</span><span class="ch">›</span>`));
    return out.join("");
  },
  ranks() {
    const tabs = `<div class="tabs"><button class="${S.rankTab === "ranks" ? "on" : ""}" data-rtab="ranks">ยศ & สิทธิ์</button><button class="${S.rankTab === "menu" ? "on" : ""}" data-rtab="menu">เมนูซ้าย</button><button class="${S.rankTab === "snap" ? "on" : ""}" data-rtab="snap">💾 บันทึก / คืนค่า</button></div>`;
    return tabs + (S.rankTab === "menu" ? renderMenuEditor() : S.rankTab === "snap" ? renderSnaps() : renderRankEditor());
  },

  shortcut(id) {
    const editing = S.scEdit && S.scEdit.page === id;
    const btns = editing ? S.scEdit.buttons : (S.menu.shortcuts || {})[id] || [];
    const G = [["w", "📍 วาร์ป", "ไป"], ["a", "📢 ประกาศ", "ส่ง"], ["s", "⚙️ ตั้งค่าชุด", "ใช้"]];
    const desc = (b) => (b.k === "w" ? `${b.who === "all" ? "ดึงทุกคน" : "วาร์ปตัวเอง"} · ${b.place ? (b.pn ? `📍 ${b.pn}` : "⚠️ สถานที่นี้ถูกลบแล้ว กดแก้เพื่อเลือกใหม่") : `${Math.round(b.x)}, ${Math.round(b.y)}, ${Math.round(b.z)}`}` : b.k === "a" ? b.text : presetText(b));
    const head = S.head ? (editing ? `<button class="btn" data-sc="cancel">ยกเลิก</button><button class="btn p" data-sc="save">✓ บันทึก</button>` : `<button class="btn" data-sc="edit">✎ แก้หน้านี้</button>`) : "";
    let body = G.map(([k, g, verb]) => {
      const L = btns.filter((b) => b.k === k);
      if (!L.length) return "";
      return `<div class="sec">${g}</div>` + L.map((b, i) => row(editing ? "" : `data-run="${esc(b.id)}"`, `<span class="ic ${k}">${esc(b.icon)}</span>`, esc(b.name), esc(desc(b)),
        editing ? `<button class="mini" data-scmv="${esc(b.id)}" data-dir="-1" ${i === 0 ? "disabled" : ""}>▲</button><button class="mini" data-scmv="${esc(b.id)}" data-dir="1" ${i === L.length - 1 ? "disabled" : ""}>▼</button><button class="mini" data-sced="${esc(b.id)}">✎</button><button class="mini" data-scdel="${esc(b.id)}">🗑</button>` : `<span class="btn sm">${verb} ›</span>`, !editing)).join("");
    }).join("");
    if (!btns.length) body = `<div class="empty">ยังไม่มีปุ่ม${S.head && !editing ? " · กด ✎ แก้หน้านี้ เพื่อเพิ่ม" : ""}</div>`;
    return `<div class="sec"><span class="grow">${editing ? "โหมดแก้: ▲▼ เรียง · ✎ แก้ · 🗑 ลบ · กดบันทึกเมื่อเสร็จ" : "กดปุ่มเพื่อใช้งานทันที"}</span>${head}</div>${body}${editing ? `<div class="add" data-sc="add">＋ เพิ่มปุ่ม (วาร์ป / ประกาศ / ตั้งค่าชุด)</div>` : ""}`;
  },
};

function presetText(b) {
  const w = ((S.settings && S.settings.weathers) || []).find((x) => x.name === b.weather);
  const seasons = ["ใบไม้ผลิ", "ฤดูร้อน", "ใบไม้ร่วง", "ฤดูหนาว"];
  return [b.time, b.day === "freeze" ? "หยุดเวลา" : b.day ? `1 วัน = ${dayLabel(b.day)}` : null, b.weather ? (b.weather === "auto" ? "🎲 สุ่มอากาศ" : w ? w.label : b.weather) : null, b.season != null ? seasons[b.season] : null].filter(Boolean).join(" · ");
}
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} นาที` : ""}` : `${m} นาที`);
const dayLabel = (min) => (min % 60 === 0 ? `${min / 60} ชม.` : `${min} นาที`);

// ---------- 💾 บันทึก / คืนค่า ตั้งค่าทุกระบบ (v1.11.0 · เฉพาะ Head_Admin) ----------
const snapWhen = (iso) => { const d = new Date(iso); return isNaN(d) ? "-" : d.toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }); };
function renderSnaps() {
  const D = S.snaps;
  if (!D) return `<div class="empty">กำลังโหลด…</div>`;
  const out = [`<div class="sec">เก็บค่าตั้งของทุกระบบในเมนูแอดมิน (ไม่รวมข้อมูลผู้เล่น) · เก็บ ${D.keep || 10} ชุดล่าสุด</div>`,
    `<div class="rw"><input id="snap-label" class="in" style="flex:1" maxlength="40" placeholder="ชื่อชุด (ไม่ใส่ก็ได้) เช่น ก่อนเปิด Close Beta" data-keep="no" /><button class="btn p" data-do="snapSave">💾 บันทึกค่าตอนนี้</button></div>`];
  // v1.11.9 รอคืนค่า: ต้อง stop ก่อน (ระบบเขียนค่าเก่าตอนปิด แล้วเมนูเขียนชุดที่คืนทับให้) แล้วค่อย start · restart เร็วเกิน = ค่าไม่ติด
  const R = D.restored, P = D.pending || [];
  if (P.length || (R && R.failed && R.failed.length)) {
    out.push(`<div class="sec h"><span class="grow">↩ รอคืนค่า · พิมพ์ใน console ทีละระบบ: stop ก่อน แล้วค่อย start (อย่าใช้ restart / ensure)</span>${P.length ? `<button class="btn sm" data-do="snapCancel">ยกเลิกรายการ</button>` : ""}</div>`);
    out.push(P.map((x) => `<div class="rw"><span class="ic">${x.written ? "▶️" : "⏹"}</span><div class="t"><div class="a" style="user-select:text;font-family:monospace">${x.written ? `start ${esc(x.res)}` : `stop ${esc(x.res)}`}</div><div class="b">${x.written ? "เขียนไฟล์แล้ว · start ได้เลย" : "ยังไม่ได้ stop"}</div></div></div>`).join(""));
    if (R && R.failed && R.failed.length) out.push(`<div class="rw"><div class="t"><div class="b" style="color:var(--te66, #e66)">เขียนไม่ได้: ${esc(R.failed.join(", "))}</div></div></div>`);
    if (R) out.push(`<div class="rw"><div class="t"><div class="b">ค่าก่อนคืนถูกบันทึกเป็นชุด "ก่อนคืนค่า" ไว้แล้ว</div></div></div>`);
  }
  out.push(`<div class="sec h"><span class="grow">ชุดที่บันทึกไว้ (${D.list.length})</span><button class="btn sm" data-do="snapList">↻ รีเฟรช</button></div>`);
  out.push(D.list.map((x) => row("", `<span class="ic">💾</span>`, esc(x.label || snapWhen(x.at)), `${x.label ? esc(snapWhen(x.at)) + " · " : ""}โดย ${esc(x.by)} · ${x.count} ไฟล์ จาก ${(x.res || []).length} ระบบ`, `<button class="btn sm d" data-snapr="${esc(x.id)}" data-name="${esc(x.label || snapWhen(x.at))}">↩ คืนค่า</button>`, false)).join("") || `<div class="empty">ยังไม่มีชุดที่บันทึก</div>`);
  return out.join("");
}

// ---------- 👑 ยศ & สิทธิ์ ----------
// v1.12.0 กรองรายการสิทธิ์ตามช่องค้นหา (ไม่วาดใหม่ เคอร์เซอร์ในช่องไม่กระโดด)
const permHit = (label) => { const q = String(S.permQ || "").trim().toLowerCase(); return !q || String(label).toLowerCase().includes(q); };
function applyPermFilter() {
  const c = $("content"); if (!c || !$("perm-q")) return;
  const q = String(S.permQ || "").trim().toLowerCase();
  const shown = {}; let n = 0;
  c.querySelectorAll("[data-pl]").forEach((el) => { const ok = !q || el.dataset.pl.includes(q); el.classList.toggle("hidden", !ok); if (ok) { shown[el.dataset.pt] = 1; n++; } });
  c.querySelectorAll("[data-ptopic]").forEach((el) => el.classList.toggle("hidden", !!q && !shown[el.dataset.ptopic]));
  c.querySelectorAll("[data-pextra]").forEach((el) => el.classList.toggle("hidden", !!q));
  $("perm-q-n").textContent = q ? (n ? `เจอ ${n}` : "ไม่พบ") : "";
}
// คีย์ในหัวข้อที่ตรงกับคำค้น (ปุ่ม เปิด/ปิดทั้งหมด มีผลแค่แถวที่ค้นเจอ)
const topicKeys = (t) => t.perms.filter((p) => permHit(`${p.label} ${p.key} ${t.name}`)).map((p) => p.key);
function renderRankEditor() {
  const R = S.ranks;
  if (S.selRank !== "head" && !R.ranks.some((r) => r.id === S.selRank)) S.selRank = R.ranks[0] ? R.ranks[0].id : "head";
  const isH = S.selRank === "head";
  const r = isH ? null : R.ranks.find((x) => x.id === S.selRank);
  const cnt = (id) => R.members.filter((m) => m.rank === id).length;
  const out = [`<div class="sec">ยศ · บน = ใหญ่กว่า · ยศล่างเตะ/แบน/ดึงยศบนไม่ได้ · กดเพื่อแก้</div>`];
  out.push(`<div class="rw click${isH ? " sel" : ""}" data-rank="head"><span class="dot" style="background:${esc(R.head.color)}"></span><div class="t"><div class="a">${esc(R.head.name)}</div><div class="b">${cnt("head")} คน · ใช้ได้ทุกอย่าง · ตั้งจาก console</div></div><span class="v">🔒</span></div>`);
  R.ranks.forEach((x, i) => out.push(`<div class="rw click${S.selRank === x.id ? " sel" : ""}" data-rank="${esc(x.id)}"><span class="dot" style="background:${esc(x.color)}"></span><div class="t"><div class="a">${esc(x.name)}</div><div class="b">${cnt(x.id)} คน · ${x.perms.length} สิทธิ์</div></div><button class="mini" data-rmove="${esc(x.id)}" data-dir="-1" ${i === 0 ? "disabled" : ""}>▲</button><button class="mini" data-rmove="${esc(x.id)}" data-dir="1" ${i === R.ranks.length - 1 ? "disabled" : ""}>▼</button></div>`));
  out.push(`<div class="rw"><input id="rank-new-name" class="in" style="flex:1" maxlength="24" placeholder="ชื่อยศใหม่" /><button class="btn p" data-do="rkAdd">＋ เพิ่มยศ</button></div>`);
  if (r) {
    const col = S.editColor || r.color;
    out.push(`<div class="sec h">ข้อมูลยศ ${esc(r.name)}</div>`,
      row("", "", "ชื่อยศ", "", `<input id="rank-edit-name" class="in" style="width:170px" maxlength="24" value="${esc(r.name)}" data-keep="no" />`, false),
      row("", "", "สี", "", `<span class="swatches">${(R.colors || []).map((c) => `<span class="swatch${String(c).toLowerCase() === String(col).toLowerCase() ? " on" : ""}" data-color="${esc(c)}" style="background:${esc(c)}"></span>`).join("")}</span>`, false),
      `<div style="display:flex;justify-content:flex-end;gap:7px;padding:2px 10px"><button class="btn d" data-do="rkDel">ลบยศนี้</button><button class="btn p" data-do="rkEdit">บันทึก</button></div>`);
  }
  const mem = R.members.filter((m) => m.rank === S.selRank).sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
  const own = (m) => (m.allow || []).length + (m.deny || []).length;
  out.push(`<div class="sec h">สมาชิก ${esc(isH ? R.head.name : r ? r.name : "-")} (${mem.length})</div>`);
  out.push(mem.map((m) => row("", "", esc(m.name) + nmSub(m.sub), (m.online ? `ออนไลน์ [${esc(m.id)}]` : "ออฟไลน์") + (!isH && own(m) ? ` · ตั้งสิทธิ์เฉพาะคน ${own(m)} อย่าง` : ""), isH ? "" : `<button class="btn sm${S.selMember === m.acc ? " p" : ""}" data-mperm="${esc(m.acc)}">สิทธิ์รายคน${own(m) ? ` (${own(m)})` : ""}</button><button class="btn sm" data-mdel="${esc(m.acc)}" data-name="${esc(m.name)}">ถอดยศ</button>`, false)).join("") || `<div class="empty">ยังไม่มีสมาชิก</div>`);
  if (r) out.push(`<div class="add" data-do="rkMemberPick">＋ ให้ยศ ${esc(r.name)} กับผู้เล่นที่ออนไลน์</div>`);
  // สิทธิ์ (v1.12.0 + ช่องค้นหา + สิทธิ์รายคน)
  const M = S.selMember ? mem.find((m) => m.acc === S.selMember) : null;
  if (!M || isH) S.selMember = null;
  const ofRank = (k) => isH || (r && r.perms.includes(k));
  const modeOf = (k) => (M && (M.deny || []).includes(k) ? "off" : M && (M.allow || []).includes(k) ? "on" : "rank");
  const has = (k) => (M ? (modeOf(k) === "off" ? false : modeOf(k) === "on" ? true : ofRank(k)) : ofRank(k));
  const total = R.topics.reduce((n, t) => n + t.perms.length, 0);
  const on = R.topics.reduce((n, t) => n + t.perms.filter((p) => has(p.key)).length, 0);
  const custom = R.topics.filter((t) => t.custom);
  if (M) out.push(`<div class="sec h"><span class="grow">สิทธิ์เฉพาะ ${esc(M.name)} <span class="mu" style="font-weight:500">ยศ ${esc(r.name)}</span></span><span class="mu" style="font-weight:500">ใช้ได้ ${on} จาก ${total} · ตั้งเอง ${own(M)} · บันทึกทันที</span><button class="btn sm" data-do="mpBack">‹ กลับไปสิทธิ์ของยศ</button></div>`,
    `<div class="sec">ตามยศ = ใช้ตามยศ ${esc(r.name)} · เปิด / ปิด = เฉพาะ ${esc(M.name)} คนเดียว ไม่กระทบคนอื่นในยศ</div>`);
  else out.push(`<div class="sec h"><span class="grow">สิทธิ์ของ ${esc(isH ? R.head.name : r.name)}</span><span class="mu" style="font-weight:500">ใช้ได้ ${on} จาก ${total}${isH ? " · Head ใช้ได้ทุกอย่าง" : " · บันทึกทันที"}</span></div>`);
  out.push(`<div class="rw"><input id="perm-q" class="in" style="flex:1" maxlength="30" placeholder="🔍 ค้นหาสิทธิ์ เช่น แบน วาร์ป ฟาร์ม" value="${esc(S.permQ)}" data-keep="no" /><span id="perm-q-n" class="mu"></span></div>`);
  const pl = (t, p) => `data-pt="${esc(t.id)}" data-pl="${esc(`${p.label} ${p.key} ${t.name}`.toLowerCase())}"`;
  const seg = (k) => { const md = modeOf(k); return `<span class="seg3">${[["rank", `ตามยศ ${ofRank(k) ? "✓" : "✗"}`], ["on", "เปิด"], ["off", "ปิด"]].map(([v, l]) => `<button class="${md === v ? `on m-${v}` : ""}" data-mp="${esc(k)}" data-mode="${v}">${l}</button>`).join("")}</span>`; };
  if (M) {
    for (const t of R.topics) {
      if (!t.perms.length) continue;
      const n = t.perms.filter((p) => has(p.key)).length;
      out.push(`<div class="sec h" data-ptopic="${esc(t.id)}"><span class="grow">${t.custom ? "⭐" : "📁"} ${esc(t.name)} <span class="mu" style="font-weight:500">${n}/${t.perms.length}</span></span><button class="btn sm" data-mtall="${esc(t.id)}" data-mode="rank">ตามยศทั้งหมด</button><button class="btn sm" data-mtall="${esc(t.id)}" data-mode="on">เปิดทั้งหมด</button><button class="btn sm" data-mtall="${esc(t.id)}" data-mode="off">ปิดทั้งหมด</button></div>`);
      out.push(t.perms.map((p) => row(pl(t, p), "", esc(p.label), t.custom ? `จาก ${esc(p.resource)}` : "", seg(p.key), false)).join(""));
    }
    return out.join("");
  }
  for (const t of R.topics) {
    const n = t.perms.filter((p) => has(p.key)).length, ci = custom.indexOf(t);
    out.push(`<div class="sec h" data-ptopic="${esc(t.id)}"><span class="grow">${t.custom ? "⭐" : "📁"} ${S.renaming === t.id ? `<input class="in" data-tname="${esc(t.id)}" id="tname" value="${esc(t.name)}" maxlength="32" data-keep="no" />` : esc(t.name)} <span class="mu" style="font-weight:500">${n}/${t.perms.length}</span></span>
      ${t.custom ? `${S.renaming === t.id ? `<button class="mini" data-tsave="${esc(t.id)}">✓</button>` : `<button class="mini" data-tren="${esc(t.id)}">✎</button>`}<button class="mini" data-tmove="${esc(t.id)}" data-dir="-1" ${ci === 0 ? "disabled" : ""}>▲</button><button class="mini" data-tmove="${esc(t.id)}" data-dir="1" ${ci === custom.length - 1 ? "disabled" : ""}>▼</button><button class="mini" data-tdel="${esc(t.id)}" data-name="${esc(t.name)}">🗑</button>` : ""}
      ${r && t.perms.length ? `<button class="btn sm" data-tall="${esc(t.id)}" data-on="1">เปิดทั้งหมด</button><button class="btn sm" data-tall="${esc(t.id)}" data-on="0">ปิดทั้งหมด</button>` : ""}</div>`);
    out.push(t.perms.map((p) => row(pl(t, p), "", esc(p.label), t.custom ? `จาก ${esc(p.resource)}` : "", `${t.custom ? `<button class="mini" data-unassign="${esc(p.key)}" title="ย้ายกลับหัวข้อเดิม">↩</button>` : ""}${sw(has(p.key), `data-perm="${esc(p.key)}"`, !r)}`, false)).join("") || `<div class="empty" data-pextra="1">ยังไม่มีฟังก์ชัน</div>`);
    if (t.custom) out.push(`<div class="add" data-pextra="1" data-assign="${esc(t.id)}">＋ เพิ่มฟังก์ชันเข้าหัวข้อนี้</div>`);
  }
  out.push(`<div class="sec h">สร้างหัวข้อสิทธิ์ใหม่</div><div class="rw"><input id="topic-new-name" class="in" style="flex:1" maxlength="32" placeholder="เช่น ทีมดูแลกิจกรรม" /><button class="btn p" data-do="rkTopicAdd">สร้าง</button></div>`);
  return out.join("");
}

// ---------- 👑 เมนูซ้าย ----------
function draftMenu() { if (!S.menuDraft) S.menuDraft = JSON.parse(JSON.stringify(menuItems())); return S.menuDraft; }
function renderMenuEditor() {
  const M = draftMenu();
  const ranks = [{ id: "head", name: "Head", color: "#b8860b" }].concat(S.ranks.ranks.map((r) => ({ id: r.id, name: r.name, color: r.color })));
  const out = [`<div class="sec">▲▼ เรียง · ✎ เปลี่ยนชื่อ · 🙈 ซ่อน · กดป้ายยศเพื่อเลือกยศที่เห็น (ไม่เลือกเลย = ทุกยศเห็น) · กดบันทึกเมื่อเสร็จ</div>`];
  M.forEach((m, i) => {
    const lock = m.kind === "page" && m.page === "ranks";
    const nm = S.menuRen === m.id ? `<input id="mren" class="in" value="${esc(m.name)}" maxlength="24" data-keep="no" style="width:150px" />` : m.kind === "group" ? `<span class="mu" style="font-size:11px">── ${esc(m.name)}</span>` : esc(m.name);
    const tag = m.kind === "short" ? ` <span class="tag" style="background:var(--c17304d, #17304d);color:var(--t7bb6ff, #7bb6ff)">ปุ่มลัด</span>` : "";
    const rk = m.kind === "group" ? "" : `<span class="rk">${ranks.map((r) => { const onr = r.id === "head" || !m.ranks || !m.ranks.length || m.ranks.includes(r.id); return `<b class="${onr ? "on" : ""}" style="${onr ? `background:${esc(r.color)}` : ""}" data-mrk="${i}:${esc(r.id)}">${esc(r.name)}</b>`; }).join("")}</span>`;
    out.push(`<div class="rw" style="${m.hidden ? "opacity:.45" : ""}${m.kind === "group" ? ";background:#141417" : ""}"><div class="t"><div class="a" style="font-weight:${m.kind === "group" ? 500 : 700}">${nm}${tag}${m.hidden ? ' <span class="tag" style="background:var(--c3a3a3f, #3a3a3f)">ซ่อน</span>' : ""}</div></div>${rk}
      <button class="mini" data-mmv="${i}" data-dir="-1" ${i === 0 ? "disabled" : ""}>▲</button><button class="mini" data-mmv="${i}" data-dir="1" ${i === M.length - 1 ? "disabled" : ""}>▼</button>
      <button class="mini" data-mren="${esc(m.id)}">${S.menuRen === m.id ? "✓" : "✎"}</button>
      ${m.kind === "group" ? "" : lock ? `<button class="mini" disabled title="ซ่อนไม่ได้">🔒</button>` : `<button class="mini" data-mhide="${i}">${m.hidden ? "👁" : "🙈"}</button>`}
      ${m.kind !== "page" ? `<button class="mini" data-mdel="${i}" data-name="${esc(m.name)}">🗑</button>` : ""}</div>`);
  });
  out.push(`<div style="display:flex;flex-wrap:wrap;gap:7px;padding:10px 6px"><button class="btn" data-mn="addShort">＋ เพิ่มหน้าปุ่มลัด</button><button class="btn" data-mn="addGroup">＋ เพิ่มหัวข้อกลุ่ม</button><button class="btn" data-mn="reset">↺ กลับค่าเริ่มต้น</button><span style="flex:1"></span><button class="btn" data-mn="cancel">ยกเลิก</button><button class="btn p" data-mn="save">✓ บันทึกเมนู</button></div>
    <div class="sec">Head เห็นทุกเมนูที่ไม่ได้ซ่อน · หน้า "จัดการยศ" ซ่อนไม่ได้ · ปุ่มข้างในยังเช็กสิทธิ์ตามเดิม</div>`);
  return out.join("");
}

// ---------------------------------------------------------------------
// ปุ่มลัด: ฟอร์มเพิ่ม/แก้
// ---------------------------------------------------------------------
function buttonForm(k, b, done) {
  b = b || {};
  const s = S.settings || {}, wx = s.weathers || [];
  const seasons = ["ใบไม้ผลิ", "ฤดูร้อน", "ใบไม้ร่วง", "ฤดูหนาว"];
  let f = `<h4>${b.id ? "แก้ปุ่ม" : "ปุ่มใหม่"}: ${{ w: "วาร์ปไปจุด", a: "ประกาศสำเร็จรูป", s: "ตั้งค่าชุด" }[k]}</h4>
    <div class="r2"><div><div class="fl">ไอคอน</div><input id="bf-icon" class="in" maxlength="4" value="${esc(b.icon || { w: "📍", a: "📢", s: "⚙️" }[k])}" /></div><div><div class="fl">ชื่อปุ่ม</div><input id="bf-name" class="in" maxlength="40" value="${esc(b.name || "")}" placeholder="เช่น ห้องโถงใหญ่" /></div></div>`;
  const pins = S.warpPins || [];
  if (k === "w" && !pins.length && b.x == null) return pickList(S.warpPins ? "ยังไม่มีสถานที่ที่ปักไว้" : "ยังอ่านรายชื่อสถานที่ไม่ได้", [["go", "📍 ไปหน้าสถานที่", "ปักสถานที่ที่แท็บ แอดมิน ก่อน แล้วกลับมาเพิ่มปุ่ม"]], "", () => go("warp"));
  if (k === "w") f += `<div class="fl">สถานที่ (ปักและย้ายได้ที่หน้าสถานที่)</div><select id="bf-place" class="in">${b.x != null && !b.place ? `<option value="" selected>พิกัดเดิมของปุ่มนี้ (${Math.round(b.x)}, ${Math.round(b.y)}, ${Math.round(b.z)})</option>` : b.place && !pins.some((p) => p.id === b.place) ? `<option value="" selected>เลือกสถานที่…</option>` : ""}${[...new Set(pins.map((p) => p.cat))].map((c) => `<optgroup label="${esc(c || "อื่นๆ")}">${pins.filter((p) => p.cat === c).map((p) => `<option value="${esc(p.id)}" ${p.id === b.place ? "selected" : ""}>${esc(`${p.icon} ${p.name}`)}</option>`).join("")}</optgroup>`).join("")}</select>
    <div class="fl">ใครวาร์ป</div><select id="bf-who" class="in"><option value="me" ${b.who !== "all" ? "selected" : ""}>ตัวเอง (ต้องมีสิทธิ์วาร์ป)</option><option value="all" ${b.who === "all" ? "selected" : ""}>ดึงผู้เล่นทุกคนไปที่นั่น (ต้องมีสิทธิ์ดึงมา)</option></select>`;
  if (k === "a") f += `<div class="fl">ข้อความประกาศ</div><textarea id="bf-text" class="in" rows="3" maxlength="300">${esc(b.text || "")}</textarea>`;
  if (k === "s") f += `<div class="fl">เลือกเฉพาะที่จะเปลี่ยน (อันไหนไม่เปลี่ยนให้ปล่อยว่าง)</div><div class="r2">
    <div><div class="fl">เวลา (ชั่วโมง:นาที)</div><input id="bf-time" class="in" maxlength="5" value="${esc(b.time || "")}" placeholder="เช่น 22:00" /></div>
    <div><div class="fl">ความยาว 1 วัน</div><select id="bf-day" class="in"><option value="">ไม่เปลี่ยน</option>${[[24, "24 นาที (ปกติ)"], [60, "1 ชม."], [120, "2 ชม."], [360, "6 ชม."], [720, "12 ชม."], [1440, "24 ชม."], ["freeze", "หยุดเวลา"]].map(([v, l]) => `<option value="${v}" ${String(b.day) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div><div class="fl">สภาพอากาศ</div><select id="bf-wx" class="in"><option value="">ไม่เปลี่ยน</option><option value="auto" ${b.weather === "auto" ? "selected" : ""}>🎲 สุ่มเปลี่ยนเอง</option>${wx.map((w) => `<option value="${esc(w.name)}" ${b.weather === w.name ? "selected" : ""}>${esc(w.label)}</option>`).join("")}</select></div>
    <div><div class="fl">ฤดู</div><select id="bf-season" class="in"><option value="">ไม่เปลี่ยน</option>${seasons.map((n, i) => `<option value="${i}" ${b.season === i ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>`;
  f += `<div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn p" data-ok>บันทึก</button></div>`;
  openSheet(f, (_, el) => {
    const out = { id: b.id || "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), k, icon: $("bf-icon").value.trim(), name: $("bf-name").value.trim() };
    if (!out.name) { $("bf-name").classList.add("bad"); $("bf-name").focus(); return false; }
    if (k === "w") {
      const pin = pins.find((p) => p.id === $("bf-place").value);
      if (!pin && (b.x == null || b.place)) { $("bf-place").classList.add("bad"); return false; }
      Object.assign(out, pin ? { place: pin.id, pn: pin.name, x: null, y: null, z: null } : { x: b.x, y: b.y, z: b.z }, { who: $("bf-who").value });
    }
    if (k === "a") { out.text = $("bf-text").value.trim(); if (!out.text) { $("bf-text").classList.add("bad"); return false; } }
    if (k === "s") {
      const t = $("bf-time").value.trim(); if (t && !parseTime(t)) { $("bf-time").classList.add("bad"); return false; }
      const pt = t ? parseTime(t) : null;
      Object.assign(out, { time: pt ? `${pad(pt.h)}:${pad(pt.m)}` : null, day: $("bf-day").value === "" ? null : $("bf-day").value === "freeze" ? "freeze" : Number($("bf-day").value), weather: $("bf-wx").value || null, season: $("bf-season").value === "" ? null : Number($("bf-season").value) });
      if (!out.time && !out.day && !out.weather && out.season == null) { toast("เลือกอย่างน้อย 1 อย่าง", false); return false; }
    }
    done(out);
  });
}
let pendingPosField = null;

// ---------------------------------------------------------------------
// แปลงค่า
// ---------------------------------------------------------------------
function parseCoords(text) {
  const n = String(text || "").match(/-?\d+(?:\.\d+)?/g);
  if (!n || n.length !== 3) return null;
  const [x, y, z] = n.map(Number);
  return [x, y, z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e7) ? { x, y, z } : null;
}
function parseTime(text) {
  const m = String(text || "").trim().match(/^(\d{1,2})(?:[:.](\d{1,2}))?$/);
  if (!m) return null;
  const h = +m[1], mi = +(m[2] || 0);
  return h <= 23 && mi <= 59 ? { h, m: mi } : null;
}

// ---------------------------------------------------------------------
// v1.11.8 ค่าที่กำลังแก้ไม่เด้งกลับ: หน้าเมนูวาดใหม่เองบ่อย (มีคนเข้า/ออก · ข้อมูลระบบอื่นอัปเดต)
// เดิมช่องที่แก้แล้วแต่ยังไม่กดบันทึกกลับเป็นค่าเดิม (ทุกหน้า รวมหน้าเสริมจาก resource อื่นที่วาด #content เอง)
// - จำช่องที่ผู้ใช้แก้ (พิมพ์ / ติ๊ก / เลือก) ไว้ · วาดใหม่แล้วใส่ค่าที่แก้กลับ ถ้ายังอยู่หน้าเดิม
// - ค่าที่วาดใหม่ตรงกับที่แก้ = บันทึกแล้ว เลิกจำ · กดปุ่มบันทึก = เลิกจำทั้งหมด ให้เห็นค่าจริงจากเซิร์ฟ
// - ช่องที่เปลี่ยนแล้วส่งคำสั่งทันที (สวิตช์เปิด/ปิด) ไม่จำ ให้แสดงตามเซิร์ฟ
// ---------------------------------------------------------------------
const formKeep = { page: null, dirty: new Map(), dropNext: false, busy: false };
const isField = (el) => el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !["button", "submit", "file", "hidden"].includes(el.type);
const isCheck = (el) => el.type === "checkbox" || el.type === "radio";
// ชื่อช่อง: id ถ้ามี · ไม่มี id ใช้ชนิด + data-* + name + ลำดับในหน้า (ไม่มีอะไรเลย = ไม่จำ)
function fieldKey(el, root) {
  if (el.id) return "#" + el.id;
  const attrs = Object.keys(el.dataset || {}).sort().map((k) => `${k}=${el.dataset[k]}`);
  if (el.name) attrs.push(`name=${el.name}`);
  if (isCheck(el) && el.value && el.value !== "on") attrs.push(`value=${el.value}`);
  if (!attrs.length) return null;
  const sig = `${el.tagName}[${attrs.join("|")}]`;
  let n = 0;
  for (const x of root.querySelectorAll(el.tagName)) { if (x === el) break; if (!x.id && fieldSig(x) === sig) n++; }
  // v1.12.3 หน้าเสริมบอกได้ว่าช่องนี้เป็นของชิ้นไหน (data-keep-scope ที่กล่องครอบ เช่น ไอเท็ม/หมวดที่เปิดอยู่) → ชิ้นอื่นไม่ได้ค่าที่พิมพ์ค้างไป
  const sc = el.closest && el.closest("[data-keep-scope]");
  return `${sc ? sc.dataset.keepScope + "|" : ""}${sig}@${n}`;
}
function fieldSig(el) {
  const attrs = Object.keys(el.dataset || {}).sort().map((k) => `${k}=${el.dataset[k]}`);
  if (el.name) attrs.push(`name=${el.name}`);
  if (isCheck(el) && el.value && el.value !== "on") attrs.push(`value=${el.value}`);
  return `${el.tagName}[${attrs.join("|")}]`;
}
const fieldVal = (el) => (isCheck(el) ? el.checked : el.value);
// v1.12.3 ค่าที่หน้าวาดมาให้ช่องนี้ (ก่อนผู้ใช้แก้) · ใช้แยกว่าช่องหลังวาดใหม่ยังเป็นของชิ้นเดิมไหม
function baseVal(el) {
  if (isCheck(el)) return el.defaultChecked;
  if (el.tagName === "SELECT") { const o = [...el.options].find((x) => x.defaultSelected) || el.options[0]; return o ? o.value : ""; }
  return el.defaultValue;
}
function markDirty(e) {
  const el = e.target, c = $("content");
  if (formKeep.busy || S.viewAs || !isField(el) || !c.contains(el) || (el.dataset && el.dataset.keep === "no")) return;
  if (formKeep.page !== S.page) { formKeep.page = S.page; formKeep.dirty.clear(); }
  const key = fieldKey(el, c); if (!key) return;
  const before = emitCount;
  // v1.11.10 จำค่าทันที (ก่อนหน้าเสริมวาดใหม่) · เดิมจำหลังวาดใหม่ ช่องค้นหาที่วาดใหม่ทุกตัวอักษรเลยได้ค่าเก่ากลับมา ตัวอักษรหาย/เคอร์เซอร์เด้ง
  const had = formKeep.dirty.get(key);
  formKeep.dirty.set(key, { v: fieldVal(el), base: had ? had.base : baseVal(el) });
  // ส่งคำสั่งทันทีในจังหวะเดียวกัน = สวิตช์ ไม่ต้องจำ
  setTimeout(() => { if (emitCount !== before) formKeep.dirty.delete(key); }, 0);
}
// ฟังที่ window = ก่อนตัวจัดการของหน้าเสริม (ที่ document) ที่อาจวาดหน้าใหม่ทันที
window.addEventListener("input", markDirty, true);
window.addEventListener("change", markDirty, true);
// กดปุ่มที่มีคำว่า บันทึก / save = รอบวาดใหม่ถัดไปแสดงค่าจริงจากเซิร์ฟ (ค่าที่ใช้ไม่ได้จะเห็นว่าไม่ถูกบันทึก)
$("content").addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button");
  if (!b || S.viewAs) return;
  const tag = `${b.textContent || ""} ${Object.values(b.dataset || {}).join(" ")}`;
  if (/บันทึก|save/i.test(tag)) { formKeep.dirty.clear(); formKeep.dropNext = true; }
}, true);
function restoreForm() {
  const c = $("content");
  if (formKeep.page !== S.page) { formKeep.page = S.page; formKeep.dirty.clear(); return; }
  if (formKeep.dropNext) { formKeep.dropNext = false; formKeep.dirty.clear(); return; }
  if (!formKeep.dirty.size) return;
  formKeep.busy = true;
  try {
    for (const el of c.querySelectorAll("input,select,textarea")) {
      if (!isField(el)) continue;
      const key = fieldKey(el, c); if (!key || !formKeep.dirty.has(key)) continue;
      const { v: want, base } = formKeep.dirty.get(key);
      if (fieldVal(el) === want) { formKeep.dirty.delete(key); continue; }   // เซิร์ฟได้ค่านี้แล้ว
      // v1.12.3 ช่องเดียวกันแต่ค่าตั้งต้นต่างจากตอนเริ่มแก้ = เปิดของชิ้นอื่นอยู่ (เช่น ไอเท็ม/หมวดอื่น) ไม่ใส่ค่าที่พิมพ์ไว้ให้
      if (baseVal(el) !== base) { formKeep.dirty.delete(key); continue; }
      if (isCheck(el)) el.checked = want; else el.value = want;
    }
  } catch (e) { console.error("[sixski-admin] keep form values failed:", e && e.message); }
  formKeep.busy = false;
}
// วาดใหม่จากที่ไหนก็ได้ (renderAll หรือหน้าเสริมที่ใส่ innerHTML เอง) → ใส่ค่าที่แก้กลับก่อนจอแสดงผล
// v1.11.10 เคอร์เซอร์ไม่เด้งไปท้ายช่อง: วาดหน้าใหม่ระหว่างพิมพ์ ช่องเดิมถูกแทนด้วยช่องใหม่ เคอร์เซอร์เลยไปอยู่ท้าย (หรือหลุดโฟกัส)
// จำช่องที่กำลังพิมพ์ + ตำแหน่งเคอร์เซอร์ (ฟังที่ window ก่อนหน้าเสริมจะวาดใหม่) แล้ววางเคอร์เซอร์กลับที่เดิมหลังวาดใหม่
const caret = { page: null, key: null, el: null, s: 0, e: 0, d: "none" };
const hasCaret = (el) => { try { return typeof el.selectionStart === "number"; } catch { return false; } };
function noteCaret(e) {
  const el = e.target, c = $("content");
  if (!isField(el) || isCheck(el) || !c.contains(el) || !hasCaret(el)) return;
  const key = fieldKey(el, c); if (!key) return;
  Object.assign(caret, { page: S.page, key, el, s: el.selectionStart, e: el.selectionEnd, d: el.selectionDirection || "none" });
}
for (const ev of ["input", "keyup", "mouseup"]) window.addEventListener(ev, noteCaret, true);   // ไม่ฟัง focus: ตอนวาดใหม่ระบบโฟกัสช่องใหม่เอง (เคอร์เซอร์อยู่ท้าย)
function restoreCaret() {
  if (!caret.key || caret.page !== S.page) return;
  const c = $("content"), act = document.activeElement;
  if (caret.el && caret.el.isConnected) return;                                  // ช่องที่ผู้ใช้พิมพ์ยังอยู่ = ไม่ได้วาดใหม่
  if (act && act !== document.body && !c.contains(act)) return;                // ผู้ใช้ไปพิมพ์ที่อื่นแล้ว (เช่น หน้าต่างถาม) ไม่แย่งโฟกัส
  let el = null;
  try { el = caret.key.startsWith("#") ? c.querySelector(caret.key) : [...c.querySelectorAll("input,textarea")].find((x) => fieldKey(x, c) === caret.key); } catch { el = null; }
  if (!el || !hasCaret(el)) return;
  const n = el.value.length;
  try { if (act !== el) el.focus({ preventScroll: true }); el.setSelectionRange(Math.min(caret.s, n), Math.min(caret.e, n), caret.d); } catch { /* ช่องชนิดนี้ตั้งเคอร์เซอร์ไม่ได้ */ }
}
new MutationObserver((list) => { if (list.some((m) => m.type === "childList")) { restoreForm(); restoreCaret(); } }).observe($("content"), { childList: true });

// ---------------------------------------------------------------------
// คลิก
// ---------------------------------------------------------------------
$("content").addEventListener("click", (e) => {
  const el = e.target.closest("button,[data-nav-go],[data-pl],[data-rank],[data-color],[data-set],[data-warp-who],[data-run],[data-mrk],[data-assign],[data-sec],.add");
  if (!el || el.disabled) return;
  const d = el.dataset;
  if (d.navGo) return go(d.navGo);
  if (d.refresh) return load(d.refresh);
  // วาร์ป
  if (d.warpWho) return pickList("ใครจะวาร์ป", [["", "ตัวเอง"]].concat(S.players.filter((p) => String(p.id) !== String(S.me.id)).map((p) => [p.id, `[${p.id}] ${p.nickname}`, [p.sub, p.rank].filter(Boolean).join(" · ")])), S.warpTarget, (v) => { S.warpTarget = v; renderAll(); });
  if (d.do === "getPos") { pendingPosField = "warp-input"; return emit("getPos"); }
  if (d.do === "warpGo") { const inp = $("warp-input"); const c = parseCoords(inp.value); if (!c) { inp.classList.add("bad"); return inp.focus(); } return emit("warp", { ...c, ...(S.warpTarget ? { targetId: S.warpTarget } : {}) }); }
  if (d.do === "announce") { const el2 = $("announce-input"); const text = el2.value.trim(); if (!text) return el2.focus(); emit("announce", { text }); el2.value = ""; return; }
  if (d.unban) return askText("ปลดแบน", `ปลดแบน ${d.name} ?`, null, () => emit("unban", { acc: d.unban }), { ok: "ปลดแบน" });
  // ตั้งค่า
  if (d.set) return settingPick(d.set);
  if (d.voice) return emit("setVoice", { k: d.voice, on: !el.classList.contains("on") });
  if (d.freeze) return emit("setFreeze", { on: !el.classList.contains("on") });
  if (d.secon) { if (el.disabled) return; return emit("secOn", { kind: d.secon, on: !el.classList.contains("on") }); }
  if (d.secw) return emit("secWatch", { patch: { on: !el.classList.contains("on") } });
  if (d.sec) return secPick(d.sec);
  // ปุ่มลัด
  if (d.run) return emit("scRun", { page: S.page.slice(3), btn: d.run });
  if (d.sc) return shortcutEdit(d.sc);
  if (d.scmv || d.sced || d.scdel) return shortcutBtn(d);
  // ยศ
  if (d.rtab) { S.rankTab = d.rtab; if (d.rtab === "menu") S.menuDraft = null; if (d.rtab === "snap") emit("snapList"); return renderAll(); }
  if (d.do === "snapList") return emit("snapList");
  if (d.do === "snapCancel") return askText("ยกเลิกรายการรอคืนค่า", "ไฟล์ที่คืนไปแล้วยังอยู่ แค่ไม่ต้องรอ stop / start แล้ว", null, () => emit("snapCancel"), { ok: "ยกเลิกรายการ" });
  if (d.do === "snapSave") { const inp = $("snap-label"); emit("snapSave", { label: inp ? inp.value.trim() : "" }); if (inp) inp.value = ""; return; }
  if (d.snapr) return askText("คืนค่า", `คืนค่าทุกระบบเป็นชุด "${d.name}" ? ค่าตอนนี้จะถูกบันทึกเป็นชุด "ก่อนคืนค่า" ก่อน แล้วต้อง stop แล้วค่อย start ระบบตามรายการ`, null, () => emit("snapRestore", { id: d.snapr }), { ok: "↩ คืนค่า", danger: true });
  if (d.rank) { S.selRank = d.rank; S.editColor = null; S.renaming = null; S.selMember = null; return renderAll(); }
  if (d.mperm) { S.selMember = S.selMember === d.mperm ? null : d.mperm; return renderAll(); }
  if (d.do === "mpBack") { S.selMember = null; return renderAll(); }
  if (d.mp) return emit("rkMemberPerm", { acc: S.selMember, keys: [d.mp], mode: d.mode });
  if (d.mtall) { const t = S.ranks.topics.find((x) => x.id === d.mtall); const keys = t ? topicKeys(t) : []; if (keys.length && S.selMember) emit("rkMemberPerm", { acc: S.selMember, keys, mode: d.mode }); return; }
  if (d.rmove) { e.stopPropagation(); return emit("rkMove", { id: d.rmove, dir: Number(d.dir) }); }
  if (d.color) { S.editColor = d.color; return renderAll(); }
  if (d.do === "rkAdd") { const inp = $("rank-new-name"); const name = inp.value.trim(); if (!name) return inp.focus(); const used = S.ranks.ranks.map((x) => x.color); emit("rkAdd", { name, color: (S.ranks.colors || []).slice(1).find((c) => !used.includes(c)) || (S.ranks.colors || [])[1] }); inp.value = ""; return; }
  if (d.do === "rkEdit") { const r = S.ranks.ranks.find((x) => x.id === S.selRank); if (r) emit("rkEdit", { id: r.id, name: $("rank-edit-name").value.trim(), color: S.editColor || r.color }); S.editColor = null; return; }
  if (d.do === "rkDel") { const r = S.ranks.ranks.find((x) => x.id === S.selRank); if (!r) return; const n = S.ranks.members.filter((m) => m.rank === r.id).length; return askText("ลบยศ", `ลบยศ ${r.name} ?${n ? ` สมาชิก ${n} คนจะถูกถอดยศ` : ""}`, null, () => emit("rkDel", { id: r.id }), { ok: "ลบ", danger: true }); }
  if (d.do === "rkMemberPick") {
    const pick = S.ranks.players.filter((p) => !S.ranks.members.some((m) => m.id === p.id && (m.rank === S.selRank || m.rank === "head")));
    if (!pick.length) return toast("ไม่มีผู้เล่นออนไลน์ที่ให้ยศได้", false);
    return pickList("ให้ยศกับใคร", pick.map((p) => [p.id, `[${p.id}] ${p.nickname}`, [p.sub, p.rank ? `ตอนนี้: ${p.rank}` : "ยังไม่มียศ"].filter(Boolean).join(" · ")]), "", (v) => emit("rkMemberSet", { rankId: S.selRank, targetId: v }));
  }
  if (d.mdel && S.rankTab === "ranks" && !d.mmv) return askText("ถอดยศ", `ถอดยศ ${d.name} ?`, null, () => emit("rkMemberDel", { acc: d.mdel }), { ok: "ถอดยศ", danger: true });
  if (d.perm) return emit("rkPerm", { id: S.selRank, keys: [d.perm], on: !el.classList.contains("on") });
  if (d.tall) { const t = S.ranks.topics.find((x) => x.id === d.tall); const keys = t ? topicKeys(t) : []; if (keys.length) emit("rkPerm", { id: S.selRank, keys, on: d.on === "1" }); return; }
  if (d.unassign) return emit("rkAssign", { key: d.unassign, topicId: "" });
  if (d.assign) { const all = S.ranks.topics.filter((t) => t.id !== d.assign).flatMap((t) => t.perms); return pickList("เพิ่มฟังก์ชันเข้าหัวข้อ", all.map((p) => [p.key, p.label, p.resource]), "", (v) => emit("rkAssign", { key: v, topicId: d.assign })); }
  if (d.tren) { S.renaming = d.tren; renderAll(); const i = $("tname"); if (i) i.focus(); return; }
  if (d.tsave) return saveTopic(d.tsave);
  if (d.tmove) return emit("rkTopicMove", { id: d.tmove, dir: Number(d.dir) });
  if (d.tdel) return askText("ลบหัวข้อ", `ลบหัวข้อ ${d.name} ? ฟังก์ชันข้างในจะกลับไปหัวข้อเดิม`, null, () => emit("rkTopicDel", { id: d.tdel }), { ok: "ลบ", danger: true });
  if (d.do === "rkTopicAdd") { const inp = $("topic-new-name"); const name = inp.value.trim(); if (!name) return inp.focus(); emit("rkTopicAdd", { name }); inp.value = ""; return; }
  // เมนูซ้าย
  if (d.mmv !== undefined) { const M = draftMenu(), i = +d.mmv, j = i + Number(d.dir); [M[i], M[j]] = [M[j], M[i]]; return renderAll(); }
  if (d.mren) { if (S.menuRen === d.mren) { const m = draftMenu().find((x) => x.id === d.mren); const v = $("mren").value.trim(); if (m && v) m.name = v; S.menuRen = null; } else S.menuRen = d.mren; renderAll(); if (S.menuRen && $("mren")) $("mren").focus(); return; }
  if (d.mhide !== undefined) { const m = draftMenu()[+d.mhide]; m.hidden = !m.hidden; return renderAll(); }
  if (d.mdel !== undefined && S.rankTab === "menu") { const M = draftMenu(); const m = M[+d.mdel]; return askText("ลบ", `ลบ ${m.name} ?${m.kind === "short" ? " ปุ่มในหน้านี้จะหายด้วย" : ""}`, null, () => { M.splice(+d.mdel, 1); renderAll(); }, { ok: "ลบ", danger: true }); }
  if (d.mrk) { const [i, rid] = d.mrk.split(":"); if (rid === "head") return toast("Head เห็นทุกเมนูเสมอ"); const m = draftMenu()[+i]; const all = S.ranks.ranks.map((r) => r.id); let cur = m.ranks && m.ranks.length ? m.ranks.slice() : all.slice(); cur = cur.includes(rid) ? cur.filter((x) => x !== rid) : [...cur, rid]; m.ranks = cur.length === all.length ? [] : cur.length ? cur : ["__none"]; return renderAll(); }
  if (d.mn === "addShort") return askText("เพิ่มหน้าปุ่มลัด", "ตั้งชื่อเมนู (เพิ่มปุ่มได้หลังบันทึกเมนู)", "เช่น จุดวาร์ปกิจกรรม", (name) => { if (!name) return false; draftMenu().push({ id: "s" + Date.now().toString(36), kind: "short", name, ranks: [] }); renderAll(); }, { ok: "เพิ่ม" });
  if (d.mn === "addGroup") return askText("เพิ่มหัวข้อกลุ่ม", "", "ชื่อหัวข้อ เช่น กิจกรรม", (name) => { if (!name) return false; draftMenu().push({ id: "g" + Date.now().toString(36), kind: "group", name }); renderAll(); }, { ok: "เพิ่ม" });
  if (d.mn === "reset") return askText("กลับค่าเริ่มต้น", "เมนูจะกลับเป็นแบบเดิม หน้าปุ่มลัดทั้งหมดจะถูกลบ", null, () => { emit("mnReset"); S.menuDraft = null; }, { ok: "กลับค่าเริ่มต้น", danger: true });
  if (d.mn === "cancel") { S.menuDraft = null; S.menuRen = null; return renderAll(); }
  if (d.mn === "save") { const M = draftMenu(); if (S.menuRen) { const m = M.find((x) => x.id === S.menuRen); const v = $("mren") && $("mren").value.trim(); if (m && v) m.name = v; S.menuRen = null; } emit("mnSave", { items: M }); S.menuDraft = null; return; }
});
function saveTopic(id) { const i = $("tname"); S.renaming = null; if (i && i.value.trim()) emit("rkTopicEdit", { id, name: i.value.trim() }); else renderAll(); }
$("content").addEventListener("input", (e) => e.target.classList && e.target.classList.remove("bad"));
// v1.12.0 ช่องค้นหาสิทธิ์ · Esc = ล้างคำค้น
$("content").addEventListener("input", (e) => { if (e.target.id === "perm-q") { S.permQ = e.target.value; applyPermFilter(); } });
$("content").addEventListener("keydown", (e) => { if (e.target.id === "perm-q" && e.key === "Escape" && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ""; S.permQ = ""; applyPermFilter(); } });
$("content").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey) return;
  const id = e.target.id;
  const map = { "warp-input": "warpGo", "rank-new-name": "rkAdd", "rank-edit-name": "rkEdit", "topic-new-name": "rkTopicAdd", "announce-input": "announce" };
  if (id === "tname") { e.preventDefault(); return saveTopic(e.target.dataset.tname); }
  if (id === "mren") { e.preventDefault(); const b = document.querySelector(`[data-mren="${CSS.escape(S.menuRen)}"]`); if (b) b.click(); return; }
  if (map[id]) { e.preventDefault(); const b = document.querySelector(`[data-do="${map[id]}"]`); if (b) b.click(); }
});

// ตั้งค่า: หน้าต่างเลือก
function settingPick(k) {
  const s = S.settings || {}, c = S.clock || s;
  if (k === "time") {
    const cur = clockText();
    return openSheet(`<h4>ตั้งเวลา</h4>${[["07:00", "🌅 เช้า"], ["12:00", "☀️ เที่ยง"], ["18:00", "🌇 เย็น"], ["22:00", "🌙 กลางคืน"]].map(([v, l]) => `<div class="op" data-pick="${v}"><div>${l} ${v}</div></div>`).join("")}
      <div class="op" data-pick="real"><div>🔄 ซิงตามเวลาจริงไทย<small>ล้างค่าปรับ · ถ้าหยุดเวลาอยู่ จะหยุดที่เวลาจริงตอนนี้</small></div></div>
      <div class="fl">หรือกำหนดเอง</div><div style="display:flex;gap:6px"><input id="time-in" class="in" placeholder="ชั่วโมง:นาที เช่น 06:30" value="${esc(cur)}" maxlength="5" /><button class="btn p" data-ok>ตั้ง</button></div>`,
      (v) => { if (v === "real") return emit("syncReal"); const t = parseTime(v != null ? v : $("time-in").value); if (!t) { $("time-in").classList.add("bad"); return false; } emit("setTime", t); });
  }
  if (k === "day") {
    const opts = [[24, "24 นาที", "ปกติของเกม"], [60, "1 ชม."], [120, "2 ชม."], [360, "6 ชม."], [720, "12 ชม."], [1440, "24 ชม.", "เท่าเวลาจริง"]];
    return openSheet(`<h4>ความยาว 1 วันในเกม</h4>${opts.map(([v, l, sub]) => `<div class="op" data-pick="${v}"><div>${l}${sub ? `<small>${sub}</small>` : ""}</div>${Number(s.dayMinutes) === v ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
      <div class="fl">หรือกำหนดเอง (ชั่วโมง:นาที ของเวลาจริง)</div><div style="display:flex;gap:6px"><input id="day-in" class="in" placeholder="เช่น 3:30 = 3 ชม. 30 นาที" maxlength="6" /><button class="btn p" data-ok>ตั้ง</button></div>`,
      (v) => { let min = v != null ? Number(v) : null; if (min == null) { const m = $("day-in").value.trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/); min = m ? +m[1] * 60 + +(m[2] || 0) : NaN; } if (!(min >= 3)) { $("day-in").classList.add("bad"); return false; } emit("setDay", { minutes: min }); });
  }
  if (k === "weather") {
    const wx = s.weathers || [], auto = !!(s.wx && s.wx.auto);
    openSheet(`<h4>สภาพอากาศ</h4>${s.wx ? `<div class="op" data-pick="auto"><div>🎲 สุ่มเปลี่ยนเองตามฤดู<small>${auto ? "กดซ้ำ = สุ่มใหม่ตอนนี้" : "เลือกแบบด้านล่าง = ค้างแบบนั้น"}</small></div>${auto ? '<span class="ck">✓</span>' : ""}</div>` : ""}${wx.map((w) => `<div class="op" data-pick="${esc(w.name)}"><div>${esc(w.label)}<small>${esc(w.name)}</small></div>${!auto && w.name === c.weather ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
      <div class="fl">หรือพิมพ์ชื่อในเกม (ถ้าอันบนไม่เปลี่ยน)</div><div style="display:flex;gap:6px"><input id="wx-in" class="in" placeholder="เช่น Overcast_Heavy_01" /><button class="btn p" data-ok>ตั้ง</button></div>`,
      (v) => { const name = v != null ? v : $("wx-in").value.trim(); if (!name) return false; emit("setWeather", { name }); });
    $("wx-in").blur(); $("sheet-box").scrollTop = 0; return; // ให้เห็นตัวเลือกสุ่มก่อน ไม่เลื่อนลงไปที่ช่องพิมพ์
  }
  if (k === "wxmins") return pickList("อากาศเปลี่ยนทุก", s.wx.list.map((n) => [n, `${n} นาที`]), s.wx.mins, (v) => emit("setWeatherMins", { n: Number(v) }));
  if (k === "season") return pickList("ฤดู", (s.seasons || []).map((n, i) => [i, n]), c.season, (v) => emit("setSeason", { n: Number(v) }));
  if (k === "tags") return pickList("ใครเห็นป้ายบนหัว", [["all", "ทุกคนเห็น"], ["admins", "เฉพาะแอดมินเห็น", "เฉพาะคนที่มียศ"], ["off", "ปิด"]], s.tags || "all", (v) => emit("setTags", { mode: v }));
}

// หน้าปุ่มลัด: แก้ไข
function shortcutEdit(what) {
  const id = S.page.slice(3);
  if (what === "edit") { emit("scPins"); S.scEdit = { page: id, buttons: JSON.parse(JSON.stringify((S.menu.shortcuts || {})[id] || [])) }; return renderAll(); }
  if (what === "cancel") { S.scEdit = null; return renderAll(); }
  if (what === "save") { emit("scSave", { page: id, buttons: S.scEdit.buttons }); S.scEdit = null; return; }
  if (what === "add") return pickList("เพิ่มปุ่มแบบไหน", [["w", "📍 วาร์ปไปจุด", "เลือกจากหน้าสถานที่ · วาร์ปตัวเอง หรือดึงทุกคนไปที่นั่น"], ["a", "📢 ประกาศสำเร็จรูป", "ตั้งข้อความไว้ กดแล้วประกาศทันที"], ["s", "⚙️ ตั้งค่าชุด", "เวลา / ความยาววัน / อากาศ / ฤดู ในกดเดียว"]], "", (k) => { setTimeout(() => buttonForm(k, null, (b) => { S.scEdit.buttons.push(b); renderAll(); }), 0); });
}
function shortcutBtn(d) {
  const L = S.scEdit.buttons;
  if (d.scdel) { S.scEdit.buttons = L.filter((b) => b.id !== d.scdel); return renderAll(); }
  if (d.sced) { const b = L.find((x) => x.id === d.sced); return buttonForm(b.k, b, (nb) => { Object.assign(b, nb); renderAll(); }); }
  if (d.scmv) { const b = L.find((x) => x.id === d.scmv); const same = L.filter((x) => x.k === b.k); const o = same[same.indexOf(b) + Number(d.dir)]; if (!o) return; const i = L.indexOf(b), j = L.indexOf(o); [L[i], L[j]] = [L[j], L[i]]; return renderAll(); }
}

// v1.10.0 หน้า ความปลอดภัย
function secPick(k) {
  const w = S.security && S.security.watch;
  if (k === "url") return askText("URL ของ Discord Webhook", "วาง URL ที่คัดลอกจาก Discord (https://discord.com/api/webhooks/…) · อย่าส่ง URL นี้ให้ใคร", "https://discord.com/api/webhooks/…", (v) => { if (!/^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(v)) { $("ask-in").classList.add("bad"); return false; } emit("secUrl", { url: v }); }, { ok: "บันทึก", max: 300 });
  if (k === "test") return emit("secTest");
  if (k === "clear") return askText("เลิกส่งไป Discord?", "ลบ URL ของ Webhook ออกจากเซิร์ฟ", null, () => emit("secUrl", { url: "" }), { ok: "ลบ", danger: true });
  if (!w) return;
  if (k === "windowMin") return pickList("นับคะแนนย้อนหลัง", [5, 10, 15, 30, 60].map((v) => [v, `${v} นาที`]), w.windowMin, (v) => emit("secWatch", { patch: { windowMin: Number(v) } }));
  if (k === "kickAt") return pickList("เตะออกเมื่อคะแนนถึง", [[0, "ไม่เตะ (บันทึกอย่างเดียว)"], [3, "3"], [6, "6 (แนะนำ)"], [10, "10"], [20, "20"]], w.kickAt, (v) => emit("secWatch", { patch: { kickAt: Number(v) } }));
  if (k === "banAt") return pickList("แบนอัตโนมัติเมื่อคะแนนถึง", [[0, "ไม่แบน (แนะนำ)"], [10, "10"], [20, "20"], [40, "40"]], w.banAt, (v) => emit("secWatch", { patch: { banAt: Number(v) } }));
}

// ---------------------------------------------------------------------
// 👁 ดูในมุมมองยศ (Head · ดูอย่างเดียว)
// ---------------------------------------------------------------------
$("btn-view").addEventListener("click", () => {
  const list = (S.ranks.ranks || []).map((r) => [r.id, r.name, `${r.perms.length} สิทธิ์`]);
  if (!list.length) { emit("rkGet"); return toast("ยังไม่มียศอื่น หรือกำลังโหลด ลองอีกครั้ง", false); }
  pickList("ดูในมุมมองยศ (ดูอย่างเดียว)", list, "", (v) => emit("asView", { rank: v }));
});
$("btn-view-exit").addEventListener("click", () => exitView());
function exitView() {
  for (const k of Object.keys(lastPush)) delete lastPush[k];
  if (!S.viewAs) return;
  Object.assign(S, S.real); S.viewAs = null; S.real = null;
  $("app").classList.remove("viewing"); $("viewbar").classList.add("hidden");
  applyMe(); go(visiblePage(S.page) ? S.page : firstPage(), true);
}
onEvent("ui:viewAs", (v) => {
  if (!v || !v.rank) return;
  if (!S.viewAs) S.real = { perms: S.perms, head: S.head, rank: S.rank, lv: S.lv, menu: S.menu };
  S.viewAs = v.rank; S.perms = v.perms || {}; S.head = false; S.rank = v.rank; S.lv = v.lv; S.menu = v.menu || { items: [], shortcuts: {} };
  $("app").classList.add("viewing"); $("viewbar").classList.remove("hidden");
  $("viewbar-text").textContent = `👁 กำลังดูในมุมมอง: ${v.rank.name} · ดูอย่างเดียว กดอะไรไม่ได้`;
  applyMe(); go(visiblePage(S.page) ? S.page : firstPage(), true);
});
// ระหว่างดู: กันทุกการกดในส่วนเนื้อหา
for (const ev of ["click", "mousedown", "change", "keydown"]) {
  $("content").addEventListener(ev, (e) => {
    if (!S.viewAs) return;
    e.stopPropagation(); e.preventDefault();
    if (ev === "click") toast("โหมดดูอย่างเดียว · กด 'กลับเป็น Head' เพื่อใช้งาน", false);
  }, true);
}

// ---------------------------------------------------------------------
// รับข้อมูล
// ---------------------------------------------------------------------
function applyMe() {
  const r = S.head ? { name: "Head_Admin" } : S.rank;
  $("me-line").textContent = S.viewAs ? `${S.me.name} · ดูเป็น ${S.viewAs.name}` : `${S.me.name} · ${r ? r.name : "-"}`;
  $("btn-view").classList.toggle("hidden", !(S.head && !S.viewAs));
  if (S.head && !S.viewAs && !(S.ranks.ranks || []).length) emit("rkGet");
}
// v1.11.2 ถ้าหน้าที่ต้องการเพิ่งใช้ได้ (เมนู / ระบบเสริม / สิทธิ์มาทีหลัง) ให้ไปหน้านั้น
function settle() {
  if (S.want && S.page !== S.want && visiblePage(S.want)) return go(S.want, true);
  if (!visiblePage(S.page)) go(firstPage(), true); else renderAll();
}
onEvent("ui:boot", (d) => {
  d = d || {};
  for (const k of Object.keys(lastPush)) delete lastPush[k]; // เปิดเมนูใหม่: ข้อมูลรอบถัดไปวาดเสมอ
  if (d.pos && d.pos.mini) d.pos = { ...d.pos, mini: false }; // เปิดเมนูใหม่ = กางเต็มเสมอ (เมนูจับคีย์บอร์ดอยู่)
  if (d.menu && Array.isArray(d.menu.items) && !S.viewAs) S.menu = { items: d.menu.items || [], shortcuts: d.menu.shortcuts || {} };
  S.want = d.page ? String(d.page) : null;
  S.fold = new Set(d.pos && Array.isArray(d.pos.fold) ? d.pos.fold.map(String) : []);
  loadWin(d.pos || null);
  S.perms = d.perms || {}; S.head = !!d.head; S.rank = d.rank || null; S.lv = d.lv ?? 99;
  S.me = d.me || S.me; S.state = d.state || {}; S.players = d.players || [];
  S.bansCount = d.bans || 0; S.extData = {}; S.dash = S.plAll = null; PX.info = {}; S.openKey = String(d.key || "home").toLowerCase();
  if (d.clock) { S.clock = d.clock; S.clockAt = Date.now(); }
  setExts(d.exts);
  applyMe();
  if (canAny("time", "weather", "season", "tags", "voices")) emit("setGet");
  go(S.want && visiblePage(S.want) ? S.want : visiblePage(S.page) ? S.page : firstPage(), true);
});
// v1.12.2 ข้อมูลเดิมซ้ำ = ไม่ต้องวาดหน้าใหม่ (หน้าไม่เด้ง/กระพริบ)
const lastPush = {};
const same = (k, v) => { const j = JSON.stringify(v == null ? null : v); if (lastPush[k] === j) return true; lastPush[k] = j; return false; };
onEvent("ui:exts", (list) => { if (same("exts", list)) return; setExts(list); settle(); });
onEvent("ui:extn", (d) => { if (!d || !S.exts[d.id]) return; S.exts[d.id].n = Number(d.n) || 0; delete lastPush.exts; renderNav(); }); // v1.28.0 จุดแดงหลังชื่อเมนู
onEvent("ui:go", (d) => { if (d && d.page) { S.want = String(d.page); settle(); } });
onEvent("ui:perms", (d) => {
  d = d || {};
  if (same("perms", d) && !S.viewAs) return;
  if (S.viewAs) { S.real = { ...S.real, perms: d.perms || {}, head: !!d.head, rank: d.rank || null, lv: d.lv ?? 99 }; return; }
  S.perms = d.perms || {}; S.head = !!d.head; S.rank = d.rank || null; S.lv = d.lv ?? 99;
  applyMe();
  settle();
});
onEvent("ui:menu", (m) => {
  if (!m) return;
  if (same("menu", m) && !S.viewAs) return;
  if (S.viewAs) { S.real = { ...S.real, menu: { items: m.items || [], shortcuts: m.shortcuts || {} } }; return; }
  S.menu = { items: m.items || [], shortcuts: m.shortcuts || {} };
  settle();
});
onEvent("ui:tags", (t) => { if (t) { if (same("tags", t)) return; S.tags = t; if (["dash", "settings"].includes(S.page)) renderAll(); } });
onEvent("ui:state", (st) => { if (same("state", st)) return; S.state = st || {}; if (S.page === "dash") renderAll(); });
onEvent("ui:playersList", (list) => { if (same("players", list)) return; S.players = Array.isArray(list) ? list : []; renderAll(); });
onEvent("ui:ranks", (d) => { S.ranks = { ...S.ranks, ...(d || {}) }; if (S.page === "ranks") renderAll(); });
onEvent("ui:data", (msg) => {
  if (!msg || !msg.kind) return;
  if (msg.kind === "ext") {
    const d = msg.data || {}, x = EXT[d.id];
    if (d.missing || d.denied) { S.extData[d.id] = null; whoData(d.id); if (S.page === "give" || uses(d.id)) renderAll(); if (S.page === d.id) { $("content").innerHTML = `<div class="empty">${d.missing ? "ไม่พบระบบนี้<br><span class=\"mu\">resource อาจยังไม่เปิด</span>" : "คุณไม่มีสิทธิ์ใช้หน้านี้"}</div>`; } return; }
    if (d.event) { if (x && x.event) { try { x.event(d.event, d.data); } catch (err) { console.error(err); } } return; }
    S.extData[d.id] = d.data;
    const redraw = !!(x && x.data && x.data(d.data) === true);
    if (redraw && S.page === d.id) renderAll();
    else if (uses(d.id) && (redraw || !(EXT[S.page] || {}).strict)) ((EXT[S.page] || {}).draw || renderAll)();
    whoData(d.id);
    if (S.page === "give" && Object.values(GIVE_EXT).includes(d.id)) renderAll();
    return;
  }
  if (msg.kind === "hist") return histSheet(msg.data || {});
  if (DATA_IN[msg.kind]) return DATA_IN[msg.kind](msg.data);
  S[msg.kind] = msg.data;
  if (msg.kind === "bans") S.bansCount = (msg.data || []).length;
  if (msg.kind === "settings" && msg.data) { S.clock = msg.data; S.clockAt = Date.now(); }
  if (S.page === msg.kind || (msg.kind === "mods" && S.page === "bans") || (msg.kind === "snaps" && S.page === "ranks") || ((msg.kind === "needsCfg" || msg.kind === "hudCfg" || msg.kind === "lvTable") && S.page === "needscfg") || (msg.kind === "settings" && S.page.startsWith("sc:"))) renderAll(); else renderNav();
});
onEvent("ui:clock", (c) => { if (c) { S.clock = c; S.clockAt = Date.now(); } tickClock(); });
onEvent("ui:pos", (p) => {
  if (!p || !Number.isFinite(Number(p.x))) return;
  const inp = $(pendingPosField || "warp-input"); if (!inp) return;
  inp.value = `${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}`; inp.classList.remove("bad");
});
onEvent("ui:dark", (d) => { win.dark = !!(d && d.on); applyWin(); }); // v1.18.0 ค่าเดียวกับ /ondark /offdark
onEvent("ui:toast", (d) => {
  if (!d || !d.msg) return;
  toast(d.msg, d.ok !== false);
  pxSoon();
});

// Esc: ปิดหน้าต่างเลือกก่อน · ปุ่มเปิดเมนู = ปิด
const KEY_CODE = (k) => ({ home: "Home", end: "End", insert: "Insert", delete: "Delete", pageup: "PageUp", pagedown: "PageDown" })[k] || (/^f\d+$/.test(k) ? k.toUpperCase() : /^[a-z]$/.test(k) ? "Key" + k.toUpperCase() : "");
window.addEventListener("keydown", (e) => {
  const typing = e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.key === "Escape") {
    e.preventDefault();
    if (!$("sheet").classList.contains("hidden")) return closeSheet();
    if (S.viewAs) return exitView();
    if (S.renaming || S.menuRen) { S.renaming = null; S.menuRen = null; return renderAll(); }
    return emit("close");
  }
  if (!typing && e.code === KEY_CODE(S.openKey)) { e.preventDefault(); emit("close"); }
});

// วาดหน้าแรก + บอกเกมว่าพร้อม อยู่ท้าย people.js (โหลดต่อจากไฟล์นี้)
