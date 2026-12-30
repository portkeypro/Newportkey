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
  page: "self", back: [],
  overview: null, settings: null, bans: null, security: null, activity: null, selfInfo: null,
  ranks: { head: { id: "head", name: "Head_Admin", color: "#b8860b" }, colors: [], ranks: [], topics: [], members: [], players: [] },
  menu: { items: [], shortcuts: {} },
  selRank: null, editColor: null, renaming: null, rankTab: "ranks",
  sel: null, warpTarget: "",
  menuDraft: null, menuRen: null, scEdit: null, // ร่างที่ Head กำลังแก้
  needsCfg: null, hudCfg: null, spellList: false,
  viewAs: null, real: null, // v1.6.0 ดูในมุมมองยศ (ดูอย่างเดียว)
  navQ: "", fold: new Set(), permQ: "", selMember: null, // v1.12.0 ค้นหาเมนู · กลุ่มที่หุบ · ค้นหาสิทธิ์ · สิทธิ์รายคน (acc)
  exts: {}, // v1.9.1 หน้าเสริมจาก resource อื่น: id -> { script, style }
};
const can = (k) => S.head || S.perms[k] === true;
const canAny = (...ks) => ks.some(can);

// หน้าในตัว: ชื่อเริ่มต้น + เงื่อนไขสิทธิ์
const PAGES = {
  self: { show: () => canAny("godmode", "invisible", "fly", "heal", "needs", "revive") || true },
  overview: { show: () => true },
  players: { show: () => canAny("heal", "needs", "revive", "kick", "ban", "warn", "warp", "goto", "bring"), badge: () => [S.players.length, ""] },
  warp: { show: () => can("warp") },
  announce: { show: () => can("announce") },
  bans: { show: () => canAny("ban", "warn"), badge: () => [S.bansCount, "r"] },
  settings: { show: () => canAny("time", "weather", "season", "tags", "voices") },
  needscfg: { show: () => can("needsCfg") },
  security: { show: () => can("security") }, // v1.10.0
  ranks: { show: () => S.head },
  activity: { show: () => can("logs") },
  props: { show: () => !!S.exts.props },
  fit: { show: () => !!(S.exts.dorm || S.exts.clothes) },
};
const DEFAULT_MENU = [["self", "คำสั่งตัวเอง"], ["overview", "ภาพรวม"], ["#mg1", "ผู้เล่น"], ["players", "ผู้เล่น"], ["give", "แจกของ"], ["warp", "สถานที่"], ["announce", "ประกาศ"], ["bans", "รายชื่อแบน"], ["needscfg", "สถานะตัวละคร"], ["#mg5", "โลกในเกม"], ["settings", "ตั้งค่าเซิร์ฟ"], ["props", "พร็อพ"], ["#mg6", "ดูแลระบบ"], ["ranks", "จัดการยศ"], ["security", "ความปลอดภัย"], ["activity", "กิจกรรมแอดมิน"]]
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
  return i ? i.name : key === "self" ? "คำสั่งตัวเอง" : "";
}
function visiblePage(key) { const i = menuItems().find((x) => pageKey(x) === key); return !!(i && itemVisible(i)); }
function firstPage() { const i = menuItems().find(itemVisible); return i ? pageKey(i) : "self"; }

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
  const req = { overview: "overview", bans: "bans", settings: "setGet", ranks: "rkGet", self: "selfInfo", needscfg: "ndGet", security: "secGet" }[key];
  if (req) emit(req);
  if (["players", "warp", "self", "overview", "give"].includes(key)) emit("refreshPlayers");
  if (key === "give") { emit("giveList"); S.extData = {}; GP.asked = 0; } // รายการล่าสุดเสมอ
  if (key === "activity") actAsk();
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
  const fn = S.page.startsWith("sc:") ? () => RENDER.shortcut(S.page.slice(3)) : EXT[S.page] ? () => EXT[S.page].render() : S.exts[S.page] ? () => `<div class="empty">กำลังโหลด…</div>` : RENDER[S.page] || RENDER.self;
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
const uses = (id) => { const x = EXT[S.page]; return !!(x && x.also && x.also.includes(id)); };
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
  // v1.14.0 ปุ่มลัดไปหน้าอื่น: links([["shop", "🏪 ไปหน้าร้านค้า"], ["give", "🎁 แจกคัมภีร์", "scroll"]]) · หน้าที่ไม่มีสิทธิ์เห็น ไม่แสดง
  links(list) { const l = list.filter(([page]) => visiblePage(page)); return l.length ? `<div class="pl-links">${l.map(([page, label, tab]) => `<button class="btn sm" data-nav-go="${esc(page)}"${tab ? ` data-give-tab="${esc(tab)}"` : ""}>${esc(label)} ›</button>`).join("")}</div>` : ""; },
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
// v1.14.0 เซิร์ฟแปลงเป็นข้อความไทยมาให้แล้ว { t, by, icon, text, sub }
const actRow = (a) => row("", "", `<span style="font-weight:500"><b>${esc(a.by)}</b> ${esc(a.text || "")}${a.sub ? ` <span class="mu">(${esc(a.sub)})</span>` : ""}</span>`, "", `<span class="v">${fmtAt(a.t)}</span>`, false);

// ---------------------------------------------------------------------
// หน้าต่างเลือก / ถาม / แจ้งเตือน
// ---------------------------------------------------------------------
let sheetFn = null;
function openSheet(html, fn) { $("sheet-box").classList.remove("wide"); $("sheet-box").innerHTML = html; sheetFn = fn || null; $("sheet").classList.remove("hidden"); const f = $("sheet-box").querySelector("input,textarea"); if (f) f.focus(); }
function closeSheet() { $("sheet").classList.add("hidden"); sheetFn = null; }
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
const PLAYER_ACTS = [
  ["heal", "❤️ ฮีล", "ชุบ + เลือดเต็ม"], ["needs", "🍗 ฟื้นฟู", "อาหาร + น้ำ"], ["revive", "⟲ ชุบ", "ตอนตาย"], ["warp", "📍 วาร์ป", "ไปหน้าสถานที่"],
  ["goto", "🏃 ไปหา", "ไปยืนข้าง ๆ"], ["bring", "🧲 ดึงมา", "มาข้าง ๆ เรา"], ["give", "🎁 แจกของ", "ไอเทม เงิน คัมภีร์ ฯลฯ"], ["bag", "🎒 ดูกระเป๋า", "เงิน + ของทั้งหมด"],
  ["warn", "⚠️ เตือน", "เก็บเป็นประวัติ"], ["hist", "📋 ประวัติ", "เตือน เตะ แบน"], ["kick", "👢 เตะ", "ใส่เหตุผลได้"], ["ban", "🚫 แบน", "กี่วัน หรือถาวร", "dg"],
];
const RENDER = {
  self() {
    const st = S.state || {}, si = S.selfInfo || {};
    const r = S.head ? { name: "Head_Admin", color: "#b8860b" } : S.rank;
    const stats = [si.hp != null ? `เลือด ${si.hp}%` : null, si.food != null ? `🍗 อาหาร ${si.food}%` : null, si.water != null ? `💧 น้ำ ${si.water}%` : null].filter(Boolean).join(" · ");
    const cmd = [["heal", "❤️ ฮีล", "ชุบ + เลือดเต็ม"], ["needs", "🍗 ฟื้นฟู", "อาหาร + น้ำ"], ["revive", "⟲ ชุบ", "ตอนตาย"], ["warp", "📍 วาร์ป", "ไปหน้าสถานที่"]];
    const tog = [["godmode", "🛡 อมตะ", "ไม่โดนดาเมจ", !!st.god], ["invisible", "👻 ล่องหน", "คนอื่นมองไม่เห็น", !!st.invisible], ["fly", "🧹 บิน", "WASD · Space · Ctrl", !!st.fly], ["mytags", "🏷 ป้ายบนหัว", "บนจอของฉัน", S.tags.mine !== false]];
    return `<div class="card">
      <div class="who">${av(S.me.name, r && r.color)}<div><div class="n">[${esc(S.me.id)}] ${esc(S.me.name)}${rankTag(r && r.name, r && r.color)}${nmSub(S.me.sub)}</div><div class="s">${esc(stats || "-")}</div></div></div>
      <div class="cap">คำสั่ง</div>
      <div class="acts">${cmd.map(([k, l, s]) => `<button class="ab" data-self="${k}" ${can(k) ? "" : "disabled"}>${l}<small>${s}</small></button>`).join("")}</div>
      <div class="cap">สถานะ (กดเพื่อเปิด/ปิด · สีเขียว = เปิดอยู่)</div>
      <div class="acts">${tog.map(([k, l, s, on]) => `<button class="ab${on ? " on" : ""}" data-self="${k}" ${k === "mytags" || can(k) ? "" : "disabled"}>${l}<small>${on ? "เปิดอยู่" : s}</small></button>`).join("")}</div>
    </div>`;
  },

  overview() {
    const o = S.overview || {}, c = S.clock || {};
    const cards = [
      ["👥 ผู้เล่นออนไลน์", `${o.online ?? S.players.length} <small>คน</small>`, `สูงสุดวันนี้ ${o.peak ?? "-"}`, ""],
      ["🛡 แอดมินออนไลน์", `${o.adminsOnline ?? "-"} <small>/ ${o.adminsTotal ?? "-"}</small>`, esc(o.adminsBreakdown || "-"), "up"],
      ["🚫 ถูกแบน", `${o.bans ?? S.bansCount} <small>คน</small>`, o.bansToday ? `▲ +${o.bansToday} วันนี้` : "วันนี้ไม่มี", o.bansToday ? "dn" : ""],
      ["🕐 เวลาในเกม", `<span data-live-clock>${clockText()}</span>`, `1 วัน = ${esc(c.day || "-")}${c.frozen ? " · หยุด" : ""}`, ""],
    ];
    const todo = (o.todo || []).map((t) => row(`data-nav-go="${esc(t.page)}"`, "", `<span class="tt ${t.color}">${esc(t.tag)}</span>${esc(t.title)}`, esc(t.sub), `${t.count ? `<b>${esc(t.count)}</b>` : ""}<span class="v">${esc(t.go)}</span><span class="ch">›</span>`));
    return `<div class="card"><div style="font-size:18px;font-weight:700">สวัสดี ${esc(S.me.name)}</div><div class="mu" style="font-size:11px;margin-top:3px">${esc(S.head ? "Head_Admin" : S.rank ? S.rank.name : "")} · ออนไลน์ ${o.online ?? S.players.length} คน · ${clockIcon((nowClock() || {}).h || 0)} <span data-live-clock>${clockText()}</span> ${esc(c.weatherLabel || "")}</div></div>
      <div class="sec">ภาพรวมเซิร์ฟ</div>
      <div class="cards">${cards.map(([l, v, s, cls]) => `<div class="cd"><div class="l">${l}</div><div class="v">${v}</div><div class="s ${cls}">${s}</div></div>`).join("")}</div>
      <div class="sec"><span class="grow">ต้องจัดการ</span>${todo.length} เรื่อง</div>
      ${todo.join("") || `<div class="empty">✅ ไม่มีอะไรต้องจัดการ</div>`}
      ${can("logs") ? `<div class="sec"><span class="grow">กิจกรรมล่าสุด</span><button class="btn sm" data-nav-go="activity">ดูทั้งหมด</button></div>${(o.recent || []).map(actRow).join("") || `<div class="empty">ยังไม่มีกิจกรรม</div>`}` : ""}`;
  },

  players() {
    if (S.sel && !S.players.some((p) => String(p.id) === String(S.sel))) S.sel = null;
    const p = S.players.find((x) => String(x.id) === String(S.sel));
    const self = p && String(p.id) === String(S.me.id);
    const lower = p && !self && (S.head ? p.lv > 0 : S.lv < (p.lv ?? 99));
    const NEED_OK = { give: () => PAGES.give.show() && mayManage(p), bag: () => can("bagView") && mayManage(p), hist: () => canAny("ban", "warn", "kick") };
    const off = (k) => !p || !(NEED_OK[k] ? NEED_OK[k]() : can(k)) || ((k === "goto" || k === "bring") && self) || (["kick", "ban", "bring", "warn"].includes(k) && !lower);
    const note = (k, t) => (k === "hist" && p && p.warns ? `เตือนแล้ว ${p.warns} ครั้ง` : t);
    setTimeout(filterPlayers, 0);
    return `<div class="card">
      <div class="who">${p ? `${av(p.nickname, p.color)}<div><div class="n">[${esc(p.id)}] ${esc(p.nickname)}${rankTag(p.rank, p.color)}</div><div class="s">${p.sub ? `${esc(p.sub)} · ` : ""}${self ? "คุณเอง" : "เป้าหมายที่เลือก"}</div></div>` : `${av("?")}<div><div class="n">ยังไม่ได้เลือกผู้เล่น</div><div class="s">กดชื่อด้านล่างก่อน</div></div>`}</div>
      <div class="acts">${PLAYER_ACTS.map(([k, l, s, cls]) => `<button class="ab ${cls || ""}" data-pa="${k}" ${off(k) ? "disabled" : ""}>${l}<small>${note(k, s)}</small></button>`).join("")}</div>
    </div>
    <div class="sec"><span class="grow">ออนไลน์ ${S.players.length} คน · กดชื่อเพื่อเลือก</span><button class="btn sm" data-refresh="players">↻ รีเฟรช</button></div>
    <div class="pl-q"><input id="md-pq" class="in" data-keep="no" placeholder="🔍 ค้นหาชื่อ Discord หรือเลข ID" value="${esc(MD.pq)}" autocomplete="off"></div><div id="md-none" class="empty hidden">ไม่พบผู้เล่น · ถ้าเพิ่งออกไป ดูที่ รายชื่อแบน › เพิ่งออกไป</div>
    ${S.players.map((x) => `<div class="pl${String(x.id) === String(S.sel) ? " sel" : ""}" data-pl="${esc(x.id)}">${av(x.nickname, x.color)}<span>[${esc(x.id)}] ${esc(x.nickname)}${rankTag(x.rank, x.color)}${String(x.id) === String(S.me.id) ? ' <span class="mu" style="font-size:11px">(คุณ)</span>' : ""}${nmSub(x.sub)}</span><span class="rad"></span></div>`).join("") || `<div class="empty">ไม่มีผู้เล่นออนไลน์</div>`}`;
  },

  warp() {
    const w = S.players.find((x) => String(x.id) === String(S.warpTarget));
    return `<div class="sec">วาร์ปไปพิกัด · วางลงพื้นให้อัตโนมัติ</div>
      ${row('data-warp-who="1"', "", "ใครจะวาร์ป", "ตัวเอง หรือผู้เล่นคนอื่น", `<span class="v">${w ? `[${esc(w.id)}] ${esc(w.nickname)}${nmSub(w.sub)}` : "ตัวเอง"}</span><span class="ch">›</span>`)}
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
    if (can("weather")) out.push(row('data-set="weather"', "", "สภาพอากาศ", `ชื่อในเกมตอนนี้: ${esc(c.weather || "-")}`, `<span class="v">${esc(c.weatherLabel || "-")}</span><span class="ch">›</span>`));
    if (can("season")) out.push(row('data-set="season"', "", "ฤดู", "ต้นไม้ หิมะ และบรรยากาศ", `<span class="v">${esc(c.season == null ? "ตามเกม" : (s.seasons || [])[c.season] || "-")}</span><span class="ch">›</span>`));
    out.push(`<div class="sec">ป้ายบนหัว [ID] ชื่อ · สีตามยศ + แถบเลือด</div>`);
    if (can("tags")) out.push(row('data-set="tags"', "", "ใครเห็นป้าย", "ทั้งเซิร์ฟ", `<span class="v">${tagTxt}</span><span class="ch">›</span>`));
    if (can("voices")) out.push(`<div class="sec">เสียงพูดและซับของเกม · มีผลทุกคนทันที · จำไว้หลังรีสตาร์ท</div>`,
      ...[["floo", "เตาผงฟลู", "เสียงผู้หญิงที่พูดตรงเตา"], ["world", "NPC ของเกม", "ชาวบ้าน นักเรียน คนขายของ ผี และรูปภาพ"], ["characters", "NPC ที่เราวางเอง", "เช่น คนขายของในร้าน"], ["npcs", "ศัตรู", "เสียงพูดและเสียงร้องตอนสู้"]]
        .map(([k, a, b]) => row("", "", a, b, sw(!!(s.voices || {})[k], `data-voice="${k}"`), false)));
    out.push(`<div class="sec">หน้าจอผู้เล่น</div>`, row("", "", "นาฬิกามุมขวาบน", "เวลาในเกม + สภาพอากาศ ไม่มีพื้นหลัง", `<span class="v">แสดงตลอด</span>`, false));
    return out.join("");
  },

  needscfg() {
    return renderHudCfg() + renderLvTable() + renderNeedsCfg();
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
  _needs() {
    const n = S.needsCfg;
    if (!n) return `<div class="empty">กำลังโหลด…</div>`;
    if (!n.available) return `<div class="sec h">อาหาร / น้ำ</div><div class="empty">ไม่พบระบบอาหาร / น้ำ<br><span class="mu">ต้องติดตั้ง rp-needs v1.3.0 ขึ้นไป</span></div>`;
    const c = n.cfg;
    const N = [["food", "🍗", "อาหาร", "#e8a33d"], ["water", "💧", "น้ำ", "#3d9be8"], ["energy", "⚡", "พลังงาน", "#e8d33d"]];
    const mins = (k) => (c.decayPerMinute[k] > 0 ? Math.round(100 / c.decayPerMinute[k]) : 0);
    const out = [`<div class="sec h">🍴 อาหาร / น้ำ</div><div class="sec">ความเร็วที่ลด · นับจากเต็ม 100 จนหมด · มีผลทุกคนทันที</div>`];
    for (const [k, i, l, col] of N) {
      const m = mins(k);
      out.push(row(`data-nd="decay:${k}"`, `<span class="ic">${i}</span>`, `${l} หมดใน`, `ลด ${c.decayPerMinute[k]} ต่อนาที<div class="meter"><i style="width:${Math.min(100, m / 2.4)}%;background:${col}"></i></div>`, `<span class="v">${m ? hm(m) : "ไม่ลด"}</span><span class="ch">›</span>`));
    }
    // v1.27.0 ตัวคูณตามกิจกรรม (rp-needs 1.9.0)
    if (c.activity) out.push(`<div class="sec">ลดเร็วช้าตามกิจกรรม · คูณกับความเร็วด้านบน</div>`, ...ND_ACT.map(([k, i, l, sub]) => row(`data-nd="act:${k}"`, `<span class="ic">${i}</span>`, l, sub, `<span class="v">${c.activity[k]} เท่า</span><span class="ch">›</span>`)));
    const inf = c.faint.infirmary;
    out.push(`<div class="sec">เตือนผู้เล่น</div>`,
      row('data-nd="warn"', `<span class="ic">🟡</span>`, "เตือนสีเหลือง", "ขึ้นข้อความเตือนในแชต", `<span class="v">ต่ำกว่า ${c.warnAt}%</span><span class="ch">›</span>`),
      row('data-nd="crit"', `<span class="ic">🔴</span>`, "วิกฤต (สีแดงกะพริบ)", "เดินช้าลงจนกว่าจะกิน/ดื่ม", `<span class="v">ต่ำกว่า ${c.critAt}%</span><span class="ch">›</span>`),
      ...(c.faint.suppressedBy ? [`<div class="sec">หมดสติเมื่อค่าใดถึง 0</div>`,
        row("", `<span class="ic">❤️</span>`, "ปิดอยู่ · ใช้ระบบเลือดลดแทน", `${esc(c.faint.suppressedBy)} ลดเลือดจนล้ม แล้วฟื้นที่โรงพยาบาล · ตั้งได้ที่ หน้า มานา / HUD › หิว / กระหาย`, `<span class="v">${esc(c.faint.suppressedBy)}</span>`, false),
        `<div class="sec">ค่าเดิมของ rp-needs (ใช้เมื่อปิดระบบหิว/กระหายของ sixski-hud)</div>`] : [`<div class="sec">หมดสติเมื่อค่าใดถึง 0</div>`]),
      row('data-nd="reset"', `<span class="ic">😵</span>`, "ฟื้นขึ้นมาพร้อมค่า", "ค่าที่หมดจะถูกตั้งเป็นเท่านี้", `<span class="v">${c.faint.resetTo}%</span><span class="ch">›</span>`),
      row('data-nd="inf"', `<span class="ic">🏥</span>`, "ตื่นที่ห้องพยาบาล", inf ? `${Math.round(inf.x)}, ${Math.round(inf.y)}, ${Math.round(inf.z)}` : "ไม่ย้าย (ตื่นที่เดิม)", `<span class="v">${inf ? "ตั้งแล้ว" : "ปิด"}</span><span class="ch">›</span>`),
      `<div class="sec">ทั่วไป</div>`,
      row("", `<span class="ic">💤</span>`, "หยุดลดตอนออฟไลน์", "ออกเกมแล้วค่าไม่ลด", sw(c.pauseWhileOffline, 'data-ndsw="pauseWhileOffline"'), false),
      row("", `<span class="ic">🆓</span>`, "กิน/ดื่มฟรีด้วยคำสั่ง", "/eat /drink ใช้ได้โดยไม่ต้องซื้อ (ปิดเมื่อมีร้านค้า)", sw(c.freeConsume, 'data-ndsw="freeConsume"'), false),
      `<div class="sec">ของกิน / ของดื่ม · กดเพื่อแก้</div>`);
    c.items.forEach((it, i) => out.push(row(`data-nditem="${i}"`, `<span class="ic">${esc(it.icon || (it.water > it.food ? "💧" : "🍽"))}</span>`, esc(it.label), `/eat ${esc(it.id)}`,
      `<span class="v">${it.food ? `<span class="chip">🍗 ${it.food > 0 ? "+" : ""}${it.food}</span>` : ""}${it.water ? `<span class="chip">💧 ${it.water > 0 ? "+" : ""}${it.water}</span>` : ""}${it.energy ? `<span class="chip">⚡ ${it.energy > 0 ? "+" : ""}${it.energy}</span>` : ""}</span><span class="ch">›</span>`)));
    out.push(`<div class="add" data-nditem="-1">＋ เพิ่มของกิน / ของดื่ม</div>`);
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
    const desc = (b) => (b.k === "w" ? `${b.who === "all" ? "ดึงทุกคน" : "วาร์ปตัวเอง"} · ${Math.round(b.x)}, ${Math.round(b.y)}, ${Math.round(b.z)}` : b.k === "a" ? b.text : presetText(b));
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
  return [b.time, b.day === "freeze" ? "หยุดเวลา" : b.day ? `1 วัน = ${dayLabel(b.day)}` : null, b.weather ? (w ? w.label : b.weather) : null, b.season != null ? seasons[b.season] : null].filter(Boolean).join(" · ");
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
  if (k === "w") f += `<div class="fl">พิกัด</div><div style="display:flex;gap:6px"><input id="bf-xyz" class="in" value="${b.x != null ? `${Math.round(b.x)}, ${Math.round(b.y)}, ${Math.round(b.z)}` : ""}" placeholder="x, y, z" /><button class="btn" data-ok data-bfpos="1">📍 ตอนนี้</button></div>
    <div class="fl">ใครวาร์ป</div><select id="bf-who" class="in"><option value="me" ${b.who !== "all" ? "selected" : ""}>ตัวเอง (ต้องมีสิทธิ์วาร์ป)</option><option value="all" ${b.who === "all" ? "selected" : ""}>ดึงผู้เล่นทุกคนไปที่นั่น (ต้องมีสิทธิ์ดึงมา)</option></select>`;
  if (k === "a") f += `<div class="fl">ข้อความประกาศ</div><textarea id="bf-text" class="in" rows="3" maxlength="300">${esc(b.text || "")}</textarea>`;
  if (k === "s") f += `<div class="fl">เลือกเฉพาะที่จะเปลี่ยน (อันไหนไม่เปลี่ยนให้ปล่อยว่าง)</div><div class="r2">
    <div><div class="fl">เวลา (ชั่วโมง:นาที)</div><input id="bf-time" class="in" maxlength="5" value="${esc(b.time || "")}" placeholder="เช่น 22:00" /></div>
    <div><div class="fl">ความยาว 1 วัน</div><select id="bf-day" class="in"><option value="">ไม่เปลี่ยน</option>${[[24, "24 นาที (ปกติ)"], [60, "1 ชม."], [120, "2 ชม."], [360, "6 ชม."], [720, "12 ชม."], [1440, "24 ชม."], ["freeze", "หยุดเวลา"]].map(([v, l]) => `<option value="${v}" ${String(b.day) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div><div class="fl">สภาพอากาศ</div><select id="bf-wx" class="in"><option value="">ไม่เปลี่ยน</option>${wx.map((w) => `<option value="${esc(w.name)}" ${b.weather === w.name ? "selected" : ""}>${esc(w.label)}</option>`).join("")}</select></div>
    <div><div class="fl">ฤดู</div><select id="bf-season" class="in"><option value="">ไม่เปลี่ยน</option>${seasons.map((n, i) => `<option value="${i}" ${b.season === i ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>`;
  f += `<div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn p" data-ok>บันทึก</button></div>`;
  openSheet(f, (_, el) => {
    if (el && el.dataset.bfpos) { pendingPosField = "bf-xyz"; emit("getPos"); return false; }
    const out = { id: b.id || "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), k, icon: $("bf-icon").value.trim(), name: $("bf-name").value.trim() };
    if (!out.name) { $("bf-name").classList.add("bad"); $("bf-name").focus(); return false; }
    if (k === "w") { const c = parseCoords($("bf-xyz").value); if (!c) { $("bf-xyz").classList.add("bad"); return false; } Object.assign(out, c, { who: $("bf-who").value }); }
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
  const el = e.target.closest("button,[data-nav-go],[data-pl],[data-rank],[data-color],[data-set],[data-warp-who],[data-run],[data-mrk],[data-assign],[data-nd],[data-nditem],[data-hd],[data-hdspell],[data-sec],[data-lvt],.add");
  if (!el || el.disabled) return;
  const d = el.dataset;
  if (d.navGo === "give") return goGive(d.giveTab || "", "");
  if (d.navGo) return go(d.navGo);
  if (d.refresh) return load(d.refresh);
  // คำสั่งตัวเอง
  if (d.self) {
    if (d.self === "warp") { S.warpTarget = ""; return go("warp"); }
    if (d.self === "mytags") return emit("myTags", { on: S.tags.mine === false });
    emit(d.self); if (["heal", "needs", "revive"].includes(d.self)) setTimeout(() => emit("selfInfo"), 600); return;
  }
  // ผู้เล่น
  if (d.pl) { S.sel = String(S.sel) === d.pl ? null : d.pl; return renderAll(); }
  if (d.pa) {
    const p = S.players.find((x) => String(x.id) === String(S.sel)); if (!p) return;
    if (d.pa === "warp") { S.warpTarget = String(p.id) === String(S.me.id) ? "" : String(p.id); return go("warp"); }
    if (d.pa === "give") return goGive("", p.id);
    if (d.pa === "bag") return SX.act("bag", "viewBag", { sid: p.id });
    if (d.pa === "hist") return emit("hist", { targetId: p.id });
    if (d.pa === "warn") return warnSheet(p);
    if (d.pa === "kick") return askText("เตะผู้เล่น", `เตะ ${oneLine(p)} ออกจากเซิร์ฟ`, "เหตุผล (ไม่ใส่ก็ได้)", (reason) => emit("kick", { targetId: p.id, reason }), { ok: "เตะ", danger: true });
    if (d.pa === "ban") return banSheet({ name: `[${p.id}] ${p.nickname}`, sub: p.sub, id: p.id, warns: p.warns });
    return emit(d.pa, { targetId: p.id });
  }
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
  // มานา / HUD
  if (d.hd) return hudPick(d.hd);
  if (d.lvt) return lvtPick(d.lvt);
  if (d.hdspell) return hudSpellPick(d.hdspell);
  if (d.secon) { if (el.disabled) return; return emit("secOn", { kind: d.secon, on: !el.classList.contains("on") }); }
  if (d.secw) return emit("secWatch", { patch: { on: !el.classList.contains("on") } });
  if (d.sec) return secPick(d.sec);
  if (d.hdlook) { if (S.hudCfg && S.hudCfg.cfg && S.hudCfg.cfg.hud.look === d.hdlook) return; return emit("hdSet", { patch: { hud: { look: d.hdlook } }, what: `แบบ UI: ${HUD_LOOKS[d.hdlook][0]}` }); }
  if (d.hsplay) return emit("hdSound", { set: d.hsplay });
  if (d.hsset) { const t = S.hudCfg && S.hudCfg.cfg && S.hudCfg.cfg.starve; if (t && t.sndSet === d.hsset) return; return emit("hdSet", { patch: { starve: { sndSet: d.hsset } }, what: `เสียงเจ็บ: ${HURT_SETS[d.hsset][0]}` }); }
  if (d.hdsw) { const on = !el.classList.contains("on"); return emit("hdSet", { patch: d.hdsw === "block" ? { mana: { block: on } } : d.hdsw === "starveOn" ? { starve: { on } } : d.hdsw === "starveChat" ? { starve: { chat: on } } : ["deathDown", "snd", "sndRed", "banner"].includes(d.hdsw) ? { starve: { [d.hdsw]: on } } : d.hdsw === "lockLayout" ? { lockLayout: on } : { hud: { [d.hdsw]: on } }, what: `${{ block: "มานาหมดแล้วร่ายไม่ได้", starveOn: "หิว/กระหายแล้วเลือดลด", starveChat: "แจ้งเตือนหิว/กระหายในแชท", deathDown: "ตายทุกแบบแล้วล้มรอ", snd: "เสียงเจ็บตอนหิว/กระหาย", sndRed: "ขอบจอแดงวาบ", banner: "ป้ายเตือนหิว/กระหาย", hideNativeHealth: "ซ่อนแถบเลือดเดิม", hideAllNative: "ซ่อน UI เกมทั้งหมด", showId: "แสดง ID บน HUD", sway: "หลอดและโลโก้พลิ้วไหว", showLabel: "ชื่อเหนือหลอด", lockLayout: "ล็อกจัดวาง HUD ทุกคน" }[d.hdsw]} = ${on ? "เปิด" : "ปิด"}` }); }
  // อาหาร / น้ำ
  if (d.nd) return needsPick(d.nd);
  if (d.ndsw) return emit("ndSet", { patch: { [d.ndsw]: !el.classList.contains("on") }, what: d.ndsw === "freeConsume" ? "กินฟรีด้วยคำสั่ง" : "หยุดลดตอนออฟไลน์" });
  if (d.nditem !== undefined) return needsItem(+d.nditem);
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
// v1.15.0 แถบความแรง / ความเร็วของ HUD: ลากดูตัวเลข ปล่อยแล้วบันทึก
$("content").addEventListener("input", (e) => { if (e.target.dataset && e.target.dataset.hdrange) e.target.nextElementSibling.textContent = `${e.target.value}%`; });
$("content").addEventListener("change", (e) => {
  const k = e.target.dataset && e.target.dataset.hdrange; if (!k) return;
  emit("hdSet", { patch: { hud: { [k]: Number(e.target.value) } }, what: `${k === "swayAmp" ? "ความแรงของความพลิ้ว" : "ความเร็วของความพลิ้ว"} ${e.target.value}%` });
});
// v1.17.0 แถบความถี่ / ความดังของเสียงเจ็บ
$("content").addEventListener("input", (e) => { const k = e.target.dataset && e.target.dataset.hsrange; if (k) e.target.nextElementSibling.textContent = `${e.target.value}${HURT_RANGE[k][1]}`; });
$("content").addEventListener("change", (e) => {
  const k = e.target.dataset && e.target.dataset.hsrange; if (!k) return;
  emit("hdSet", { patch: { starve: { [k]: Number(e.target.value) } }, what: `${HURT_RANGE[k][0]} ${e.target.value}${HURT_RANGE[k][1]}` });
});
// v1.11.5 ช่องในตารางเลือด / มานา: พิมพ์แล้วกด Enter หรือคลิกที่อื่น = บันทึก · ลบให้ว่าง = กลับไปไล่ระดับ
$("content").addEventListener("change", (e) => { const el = e.target; if (el && el.dataset && el.dataset.lvcell) lvtCell(el); });
$("content").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey) return;
  const id = e.target.id;
  const map = { "warp-input": "warpGo", "rank-new-name": "rkAdd", "rank-edit-name": "rkEdit", "topic-new-name": "rkTopicAdd", "announce-input": "announce" };
  if (id === "tname") { e.preventDefault(); return saveTopic(e.target.dataset.tname); }
  if (e.target.dataset && e.target.dataset.lvcell) { e.preventDefault(); return e.target.blur(); }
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
    const wx = s.weathers || [];
    return openSheet(`<h4>สภาพอากาศ</h4>${wx.map((w) => `<div class="op" data-pick="${esc(w.name)}"><div>${esc(w.label)}<small>${esc(w.name)}</small></div>${w.name === c.weather ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
      <div class="fl">หรือพิมพ์ชื่อในเกม (ถ้าอันบนไม่เปลี่ยน)</div><div style="display:flex;gap:6px"><input id="wx-in" class="in" placeholder="เช่น Overcast_Heavy_01" /><button class="btn p" data-ok>ตั้ง</button></div>`,
      (v) => { const name = v != null ? v : $("wx-in").value.trim(); if (!name) return false; emit("setWeather", { name }); });
  }
  if (k === "season") return pickList("ฤดู", (s.seasons || []).map((n, i) => [i, n]), c.season, (v) => emit("setSeason", { n: Number(v) }));
  if (k === "tags") return pickList("ใครเห็นป้ายบนหัว", [["all", "ทุกคนเห็น"], ["admins", "เฉพาะแอดมินเห็น", "เฉพาะคนที่มียศ"], ["off", "ปิด"]], s.tags || "all", (v) => emit("setTags", { mode: v }));
}

// หน้าปุ่มลัด: แก้ไข
function shortcutEdit(what) {
  const id = S.page.slice(3);
  if (what === "edit") { S.scEdit = { page: id, buttons: JSON.parse(JSON.stringify((S.menu.shortcuts || {})[id] || [])) }; return renderAll(); }
  if (what === "cancel") { S.scEdit = null; return renderAll(); }
  if (what === "save") { emit("scSave", { page: id, buttons: S.scEdit.buttons }); S.scEdit = null; return; }
  if (what === "add") return pickList("เพิ่มปุ่มแบบไหน", [["w", "📍 วาร์ปไปจุด", "บันทึกพิกัด · วาร์ปตัวเอง หรือดึงทุกคนไปที่นั่น"], ["a", "📢 ประกาศสำเร็จรูป", "ตั้งข้อความไว้ กดแล้วประกาศทันที"], ["s", "⚙️ ตั้งค่าชุด", "เวลา / ความยาววัน / อากาศ / ฤดู ในกดเดียว"]], "", (k) => { setTimeout(() => buttonForm(k, null, (b) => { S.scEdit.buttons.push(b); renderAll(); }), 0); });
}
function shortcutBtn(d) {
  const L = S.scEdit.buttons;
  if (d.scdel) { S.scEdit.buttons = L.filter((b) => b.id !== d.scdel); return renderAll(); }
  if (d.sced) { const b = L.find((x) => x.id === d.sced); return buttonForm(b.k, b, (nb) => { Object.assign(b, nb); renderAll(); }); }
  if (d.scmv) { const b = L.find((x) => x.id === d.scmv); const same = L.filter((x) => x.k === b.k); const o = same[same.indexOf(b) + Number(d.dir)]; if (!o) return; const i = L.indexOf(b), j = L.indexOf(o); [L[i], L[j]] = [L[j], L[i]]; return renderAll(); }
}

// ---------------------------------------------------------------------
// v1.7.0 สถานะตัวละคร: มานา + HUD (sixski-hud)
// ---------------------------------------------------------------------
function renderNeedsCfg() { return RENDER._needs(); }
// v1.15.0 🎨 แบบ UI บนจอผู้เล่น (sixski-hud v3.0.0)
const HUD_LOOKS = { cloth: ["แบบที่ 1 ผ้าพลิ้ว", "โลโก้ HOGWHAT ประจำบ้าน ผ้าและปีกไหว", "hud-look-1.webp"], flame: ["แบบที่ 2 ตราเปลวไฟ", "โล่ประจำบ้าน มีเปลวไฟสีบ้านล้อมรอบ", "hud-look-2.webp"] };
function hudLookRows(u) {
  const head = `<div class="sec h">🎨 แบบ UI บนจอผู้เล่น</div>`;
  if (!("look" in u)) return [head, row("", `<span class="ic">⚠️</span>`, "ต้องใช้ sixski-hud v3.0.0 ขึ้นไป", "อัปเดตแล้ว restart sixski-hud", "", false)];
  const slide = (k, ic, a) => row("", `<span class="ic">${ic}</span>`, a, "", `<input type="range" class="hdr" id="hd-${k}" data-hdrange="${k}" data-keep="no" aria-label="${a}" min="20" max="250" step="5" value="${u[k]}" ${u.sway ? "" : "disabled"}><span class="v hdrv">${u[k]}%</span>`, false);
  return [head, `<div class="sec">กดเลือกแบบ ทุกคนในเซิร์ฟเปลี่ยนตามทันที · แต่ละแบบจำตำแหน่งของตัวเอง</div>`,
    `<div class="uis">${Object.entries(HUD_LOOKS).map(([k, [name, sub, pic]]) => `<button class="uic${u.look === k ? " on" : ""}" data-hdlook="${k}" aria-pressed="${u.look === k}"><img src="${pic}?v=1.15.0" alt=""><span>${name}<i>ใช้อยู่</i></span><small>${sub}</small></button>`).join("")}</div>`,
    row("", `<span class="ic">🌊</span>`, "หลอดและโลโก้พลิ้วไหว", "ปิด = ภาพนิ่งทุกคน · ผู้เล่นที่เครื่องไม่แรงปิดเฉพาะตัวเองได้ด้วย /hudsway", sw(u.sway, 'data-hdsw="sway"'), false),
    slide("swayAmp", "💪", "ความแรง"), slide("swaySpeed", "⏱", "ความเร็ว"),
    row("", `<span class="ic">🔤</span>`, "แสดงชื่อเหนือหลอด", "", sw(u.showLabel, 'data-hdsw="showLabel"'), false)];
}
// v1.17.0 เสียงเจ็บตอนหิว / กระหาย (sixski-hud 3.1.0)
const HURT_SETS = { auto: ["ตามเพศตัวละคร", "ชายใช้ชุดชายเจ็บ หญิงใช้ชุดหญิงเจ็บ"], male: ["ชายเจ็บ", "สลับ 5 เสียง"], female: ["หญิงเจ็บ", "สลับ 3 เสียง"], "male-soft": ["ชายเบา", "เสียงสั้น 1 เสียง"], "female-soft": ["หญิงเบา", "เสียงสั้น 1 เสียง"], "male-long": ["ชายร้องยาว", "1 เสียง"], heart: ["หัวใจเต้น", "ไม่ใช่เสียงคน"] };
const HURT_RANGE = { sndSec: ["เสียงดังทุกๆ", " วินาที"], sndVol: ["ความดังเสียงเจ็บ", "%"] };
function hurtRows(t) {
  const head = `<div class="sec h">🔊 เสียงเจ็บตอนหิว / กระหาย</div>`;
  if (!t || !("sndSet" in t)) return [head, row("", `<span class="ic">⚠️</span>`, "ต้องใช้ sixski-hud v3.1.0 ขึ้นไป", "อัปเดตแล้ว restart sixski-hud", "", false)];
  const slide = (k, ic, lo, hi, step) => row("", `<span class="ic">${ic}</span>`, HURT_RANGE[k][0], "", `<input type="range" class="hdr" id="hs-${k}" data-hsrange="${k}" data-keep="no" aria-label="${HURT_RANGE[k][0]}" min="${lo}" max="${hi}" step="${step}" value="${t[k]}" ${t.snd ? "" : "disabled"}><span class="v hdrv hsv">${t[k]}${HURT_RANGE[k][1]}</span>`, false);
  return [head, `<div class="sec">อาหารหรือน้ำหมดจนเลือดลด = ได้ยินเสียงเจ็บ (ได้ยินเฉพาะคนที่หิว) · กินหรือดื่มแล้วเงียบ</div>`,
    row("", `<span class="ic">🔊</span>`, "เปิดเสียงเจ็บ", t.on ? "" : "ระบบหิว/กระหายแล้วเลือดลดปิดอยู่ เสียงจึงไม่ดัง", sw(t.snd, 'data-hdsw="snd"'), false),
    `<div class="hss">${Object.entries(HURT_SETS).map(([k, [name, sub]]) => `<div class="hs${t.sndSet === k ? " on" : ""}"><button class="hsp" data-hsplay="${k}" aria-label="ฟัง ${name}">▶ ฟัง</button><button class="hsc" data-hsset="${k}" aria-pressed="${t.sndSet === k}"><b>${name}</b><small>${sub}</small><i>${t.sndSet === k ? "ใช้อยู่" : "เลือก"}</i></button></div>`).join("")}</div>`,
    slide("sndSec", "⏱", 2, 30, 1), slide("sndVol", "🎚", 5, 100, 5),
    row("", `<span class="ic">🟥</span>`, "ขอบจอแดงวาบพร้อมเสียง", "ช่วยคนที่ปิดเสียงเกม", sw(t.sndRed, 'data-hdsw="sndRed"'), false),
    row("", `<span class="ic">🪧</span>`, "ป้ายเตือนหิว / กระหายบนจอ", "ปิด = ซ่อนป้าย ใช้เสียงแทน · ป้ายนับเวลาตอนหมดสติยังขึ้นเสมอ", sw(t.banner, 'data-hdsw="banner"'), false)];
}
function renderHudCfg() {
  const h = S.hudCfg;
  if (!h) return `<div class="empty">กำลังโหลด…</div>`;
  if (!h.available) return `<div class="sec h">✨ มานา / HUD</div><div class="empty">ไม่พบ sixski-hud<br><span class="mu">ติดตั้ง resource sixski-hud เพื่อใช้มานาและ HUD</span></div>`;
  const m = h.cfg.mana, u = h.cfg.hud;
  const full = m.regen > 0 ? Math.round(m.max / m.regen) : 0;
  const posTxt = { bl: "ล่างซ้าย", tl: "บนซ้าย", br: "ล่างขวา", bc: "ล่างกลาง", custom: "กำหนดเอง" }[u.pos] || u.pos;
  const nCustom = Object.keys(m.costs || {}).length;
  const out = [`<div class="sec h">✨ มานา</div><div class="sec">ร่ายเวทใช้มานา · ฟื้นเองตามเวลา · มีผลทุกคนทันที</div>`,
    row('data-hd="max"', `<span class="ic">💠</span>`, "มานาเต็ม", "ค่าสูงสุดของทุกคน", `<span class="v">${m.max}</span><span class="ch">›</span>`),
    row('data-hd="regen"', `<span class="ic">🔄</span>`, "ฟื้นต่อวินาที", full ? `จาก 0 ถึงเต็มใน ${full >= 60 ? hm(Math.round(full / 60)) : full + " วินาที"}` : "ไม่ฟื้นเอง", `<span class="v">${m.regen} / วินาที</span><span class="ch">›</span>`),
    row('data-hd="defaultCost"', `<span class="ic">🪄</span>`, "ร่ายเวท 1 ครั้งใช้", "ค่ากลาง ใช้กับเวทที่ไม่ได้ตั้งแยก", `<span class="v">${m.defaultCost}</span><span class="ch">›</span>`),
    row('data-hd="spells"', `<span class="ic">📜</span>`, "ตั้งแยกรายเวท", nCustom ? `ตั้งไว้ ${nCustom} เวท` : "ยังไม่ได้ตั้ง (ทุกเวทใช้ค่ากลาง)", `<span class="v">${S.spellList ? "ซ่อน" : "แสดง"}</span><span class="ch">${S.spellList ? "⌄" : "›"}</span>`),
  ];
  if (S.spellList) for (const sp of h.cfg.knownSpells || []) {
    const has = Object.prototype.hasOwnProperty.call(m.costs, sp);
    out.push(row(`data-hdspell="${esc(sp)}"`, `<span class="ic" style="width:26px;height:26px;font-size:12px">✨</span>`, esc(sp), "", `<span class="v">${has ? `${m.costs[sp]}${m.costs[sp] === 0 ? " (ฟรี)" : ""}` : `ค่ากลาง (${m.defaultCost})`}</span><span class="ch">›</span>`));
  }
  out.push(row("", `<span class="ic">⛔</span>`, "มานาหมดแล้วร่ายไม่ได้", "ร่ายได้อีกเมื่อฟื้นถึงค่าที่ตั้ง", sw(m.block, 'data-hdsw="block"'), false),
    row('data-hd="unblockAt"', `<span class="ic">🔓</span>`, "ร่ายได้อีกครั้งเมื่อฟื้นถึง", "", `<span class="v">${m.unblockAt}</span><span class="ch">›</span>`),
    ...regenRows(h.cfg.regen),
    ...starveRows(h.cfg.starve),
    ...hurtRows(h.cfg.starve),
    ...hudLookRows(u),
    `<div class="sec h">🖥 HUD บนจอผู้เล่น</div><div class="sec">ID · เลือด · มานา · อาหาร · น้ำ · พื้นหลังใส · ผู้เล่นกด H ซ่อน/แสดง</div>`,
    row('data-hd="pos"', `<span class="ic">📐</span>`, "ตำแหน่ง", u.pos === "custom" ? `x ${u.x}% · y ${u.y}% ของจอ` : "ทุกคนเห็นตรงเดียวกัน", `<span class="v">${posTxt}</span><span class="ch">›</span>`),
    row('data-hd="scale"', `<span class="ic">🔍</span>`, "ขนาด", "100% = ขนาดปกติ · ย่อขยายทั้งชุด", `<span class="v">${u.scale}%</span><span class="ch">›</span>`),
    row('data-hd="labelPct"', `<span class="ic">🔤</span>`, "ขนาดชื่อเหนือหลอด", "พลังชีวิต · มานา · อาหาร · น้ำ", `<span class="v">${u.labelPct || 100}%</span><span class="ch">›</span>`),
    ...("hotFadeSec" in u ? [row('data-hd="hotFadeSec"', `<span class="ic">⏳</span>`, "แถบช่องลัดจางหายหลังใช้", "Ctrl+1–5 โชว์ตอนกดใช้ แล้วจางหายเมื่อครบเวลา (sixski-hud 2.5.2)", `<span class="v">${u.hotFadeSec === 0 ? "โชว์ตลอด" : `${u.hotFadeSec == null ? 5 : u.hotFadeSec} วิ`}</span><span class="ch">›</span>`)] : []), // v1.10.1 (sixski-hud 2.5.2)
    row("", `<span class="ic">🪪</span>`, "แสดง ID + ชื่อ บน HUD", "ป้ายมุมบนซ้ายของจอ", sw(u.showId !== false, 'data-hdsw="showId"'), false),
    // v1.9.6: ค่าจัดวางเริ่มต้นของทุกคน (sixski-hud v2.2.6 · ตั้งในเกมด้วย /hudsetdefault)
    // v1.9.18 ปุ่มใช้จัดวางของฉัน + ล็อกจัดวางทุกคน (sixski-hud v2.5.1)
    row('data-hd="layoutFromMe"', `<span class="ic">📌</span>`, "ใช้จัดวางของฉันเป็นของทุกคน", "จัดใน /hudedit กด เสร็จ แล้วกดตรงนี้ (เหมือน /hudsetdefault)", `<span class="v">ใช้</span><span class="ch">›</span>`),
    h.cfg.defLayout
      ? row('data-hd="defLayout"', `<span class="ic">🧩</span>`, "จัดวางของแอดมิน", "ตั้งไว้แล้ว · ทุกคนที่ไม่ได้จัดเองเห็นแบบนี้", `<span class="v">ล้าง</span><span class="ch">›</span>`)
      : row("", `<span class="ic">🧩</span>`, "จัดวางของแอดมิน", "ยังไม่ได้ตั้ง · ใช้ค่าของโค้ด", "", false),
    "lockLayout" in h.cfg
      ? row("", `<span class="ic">🔒</span>`, "ล็อกจัดวางทุกคนตามแอดมิน", "เปิด = ทุกคนเห็นเหมือนแอดมินเสมอ · ผู้เล่นจัดเองไม่ได้ · แอดมินยังจัดได้", sw(h.cfg.lockLayout, 'data-hdsw="lockLayout"'), false)
      : row("", `<span class="ic">🔒</span>`, "ล็อกจัดวางทุกคนตามแอดมิน", "ต้องใช้ sixski-hud v2.5.1 ขึ้นไป", "", false),
    // v1.9.5: sixski-hud v2.2.1+ ซ่อน UI เกมเสมอ ไม่มีสวิตช์แล้ว
    row("", `<span class="ic">🙈</span>`, "UI เกมถูกซ่อนเสมอ", "มินิแมพ แถบพลัง ช่องไอเทม เข็มทิศ · เหลือเวลา", "", false));
  return out.join("");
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
// v1.11.5 📈 ตารางเลือด / มานาตามเลเวล (sixski-dungeon 1.7.0 · มานาใช้ sixski-hud 2.8.0)
const LVT_KIND = { hp: "❤️ เลือด", mp: "💠 มานา" };
function renderLvTable() {
  const t = S.lvTable;
  const head = `<div class="sec h">📈 ตารางเลือด / มานาตามเลเวล</div>`;
  if (!t) return head + `<div class="empty">กำลังโหลด…</div>`;
  if (!t.available) return head + row("", `<span class="ic">⚠️</span>`, t.reason === "old" ? "ต้องใช้ sixski-dungeon v1.7.0 ขึ้นไป" : t.reason === "error" ? "อ่านตารางไม่ได้ ดู console เซิร์ฟ" : "ไม่พบ sixski-dungeon", "อัปเดตแล้ว restart sixski-dungeon", "", false);
  const nHp = Object.keys(t.set.hp).length, nMp = Object.keys(t.set.mp).length;
  const sum = (n, k) => (n ? `${LVT_KIND[k]} ตั้งไว้ ${n} เลเวล` : `${LVT_KIND[k]} ยังไม่ตั้ง (${k === "hp" ? `เลือดเกม + ${t.hpPerLevel} ต่อเลเวล${t.hpOn ? "" : " · ปิดอยู่"}` : "ใช้มานาเต็มด้านบน"})`);
  const out = [head + `<div class="sec">ใส่ค่าเองต่อเลเวล ${1}–${t.max} · ใส่แค่บางเลเวลได้ เลเวลระหว่างกลางคิดไล่ระดับให้ (ตัวจาง) · แก้แล้วคนที่ออนไลน์เปลี่ยนทันที</div>`,
    row('data-lvt="toggle"', `<span class="ic">📈</span>`, `ตาราง Lv 1–${t.maxLv}`, `${sum(nHp, "hp")} · ${sum(nMp, "mp")}`, `<span class="v">${S.lvtOpen ? "ซ่อน" : "แสดง"}</span><span class="ch">${S.lvtOpen ? "⌄" : "›"}</span>`),
    row('data-lvt="fill"', `<span class="ic">🪄</span>`, "เติมอัตโนมัติ", "ค่าเริ่มที่ Lv 1 + เพิ่มทีละเท่าไรต่อเลเวล (แทนค่าเดิมของชนิดนั้น)", `<span class="ch">›</span>`),
    row('data-lvt="clear"', `<span class="ic">🗑</span>`, "ล้างตาราง", "เลือด = กลับไปใช้เลือดเกม + เพิ่มต่อเลเวล · มานา = กลับไปใช้มานาเต็มด้านบน", `<span class="ch">›</span>`)];
  if (S.lvtOpen) {
    const hudMax = S.hudCfg && S.hudCfg.cfg && S.hudCfg.cfg.mana ? S.hudCfg.cfg.mana.max : 0; // ตารางมานาว่าง = มานาเต็มด้านบน
    const cell = (r, k) => `<input class="in lvc${r[k + "Set"] ? " set" : ""}" data-keep="no" data-lvcell="${k}:${r.lv}" inputmode="numeric" maxlength="4" value="${r[k + "Set"] ? r[k] : ""}" placeholder="${r[k] != null ? r[k] : k === "mp" && hudMax ? hudMax : "—"}" />`;
    out.push(`<div class="lvt"><div class="lvh"><span>Lv</span><span>${LVT_KIND.hp}</span><span>${LVT_KIND.mp}</span></div>${t.rows.map((r) => `<div class="lvr"><span class="lvn">${r.lv}</span>${cell(r, "hp")}${cell(r, "mp")}</div>`).join("")}</div>`);
  }
  return out.join("");
}
function lvtCell(el) {
  const [kind, lv] = el.dataset.lvcell.split(":"), raw = el.value.trim();
  if (raw === "") return emit("lvtSet", { patch: { set: { kind, lv: Number(lv), value: null } }, what: `${LVT_KIND[kind]} Lv ${lv} = ไล่ระดับ` });
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || n < 1 || n > 1000) { el.classList.add("bad"); return toast("ใส่ได้ 1–1000", false); }
  emit("lvtSet", { patch: { set: { kind, lv: Number(lv), value: n } }, what: `${LVT_KIND[kind]} Lv ${lv} = ${n}` });
}
function lvtPick(k) {
  if (k === "toggle") { S.lvtOpen = !S.lvtOpen; return renderAll(); }
  if (k === "clear") return pickList("ล้างตาราง", [["hp", "ล้างเลือด"], ["mp", "ล้างมานา"], ["all", "ล้างทั้งสองอย่าง"]], "", (v) => emit("lvtSet", { patch: { clear: v }, what: `ล้างตาราง${v === "all" ? "เลือด + มานา" : LVT_KIND[v]}` }));
  if (k === "fill") return openSheet(`<h4>เติมอัตโนมัติ</h4><div class="fl">ชนิด</div><select id="lf-kind" class="in"><option value="hp">${LVT_KIND.hp}</option><option value="mp">${LVT_KIND.mp}</option></select>
    <div class="fl">ค่าที่ Lv 1 (1–1000)</div><input id="lf-start" class="in" inputmode="numeric" value="100" />
    <div class="fl">เพิ่มต่อเลเวล (ติดลบได้ · เกิน 1000 = หยุดที่ 1000)</div><input id="lf-step" class="in" inputmode="decimal" value="10" />
    <div class="ba"><button class="btn p" data-ok>เติม</button></div>`, () => {
    const kind = $("lf-kind").value, a = Number($("lf-start").value), b = Number($("lf-step").value);
    if (!(Number.isInteger(a) && a >= 1 && a <= 1000)) { $("lf-start").classList.add("bad"); return false; }
    if (!Number.isFinite(b) || $("lf-step").value.trim() === "") { $("lf-step").classList.add("bad"); return false; }
    emit("lvtSet", { patch: { fill: { kind, start: a, step: b } }, what: `เติม${LVT_KIND[kind]} เริ่ม ${a} +${b}/เลเวล` });
  });
}
// v1.11.4 ❤️ ฟื้นเลือด (sixski-hud v2.7.0)
const REGEN_MODE = { game: "ใช้ของเกม", off: "ปิด ไม่ฟื้นเอง", custom: "ตั้งเอง" };
function regenRows(g) {
  if (!g) return [`<div class="sec h">❤️ ฟื้นเลือด</div>`, row("", `<span class="ic">⚠️</span>`, "ต้องใช้ sixski-hud v2.7.0 ขึ้นไป", "อัปเดต sixski-hud แล้ว restart", "", false)];
  const c = g.mode === "custom";
  return [`<div class="sec h">❤️ ฟื้นเลือด</div><div class="sec">เลือดฟื้นเองเมื่อไม่ได้โดนตี · หิว/กระหายจนเลือดลด = ไม่ฟื้น</div>`,
    row('data-hd="rgMode"', `<span class="ic">❤️</span>`, "โหมด", g.mode === "game" ? "เกมฟื้นให้เอง (ปรับความเร็วไม่ได้)" : g.mode === "off" ? "เลือดไม่ฟื้นเอง ต้องใช้ยา / ชุบ" : "เซิร์ฟเติมเลือดให้ตามที่ตั้ง", `<span class="v">${REGEN_MODE[g.mode] || g.mode}</span><span class="ch">›</span>`),
    c ? row('data-hd="rgRate"', `<span class="ic">🔄</span>`, "ฟื้นต่อวินาที", "เลือด (หน่วยเดียวกับ /checkhud)", `<span class="v">${g.perSec} / วินาที</span><span class="ch">›</span>`) : "",
    c ? row('data-hd="rgPause"', `<span class="ic">⚔️</span>`, "หยุดฟื้นหลังโดนตี", "นับใหม่ทุกครั้งที่เลือดลด (PvP และมอน)", `<span class="v">${g.hitPauseSec ? `${g.hitPauseSec} วินาที` : "ไม่หยุด"}</span><span class="ch">›</span>`) : "",
    c ? row('data-hd="rgNeeds"', `<span class="ic">🍞</span>`, "ฟื้นเฉพาะตอนอิ่ม", "อาหารและน้ำต้องมากกว่าค่านี้", `<span class="v">${g.minNeedsPct ? `${g.minNeedsPct}%` : "ไม่จำกัด"}</span><span class="ch">›</span>`) : ""].filter(Boolean);
}
// v1.9.8 หิว / กระหาย → เลือดลด → ล้ม → ฟื้นที่โรงพยาบาล (sixski-hud v2.3.0)
function starveRows(t) {
  if (!t) return [`<div class="sec h">🍞 หิว / กระหาย</div>`, row("", `<span class="ic">⚠️</span>`, "ต้องใช้ sixski-hud v2.3.0 ขึ้นไป", "อัปเดต sixski-hud แล้ว restart", "", false)];
  const hp = t.hospital;
  return [`<div class="sec h">🍞 หิว / กระหาย · 💀 ตาย</div><div class="sec">อาหารหรือน้ำหมด = เลือดลด · เลือดหมดหรือตาย = ล้มลงรอ แล้วฟื้นที่โรงพยาบาล</div>`,
    row("", `<span class="ic">🩸</span>`, "หิว/กระหายแล้วเลือดลด", "ปิด = อาหาร/น้ำหมดไม่มีผลกับเลือด", sw(t.on, 'data-hdsw="starveOn"'), false),
    "deathDown" in t ? row("", `<span class="ic">💀</span>`, "ตายทุกแบบแล้วล้มรอ", "มอน สัตว์ PvP ตกที่สูง · นอนตรงที่ตายตามเวลา ล้มลงนาน แล้วฟื้นที่โรงพยาบาล · ปิด = เกิดใหม่แบบเกม", sw(t.deathDown, 'data-hdsw="deathDown"'), false) : row("", `<span class="ic">💀</span>`, "ตายทุกแบบแล้วล้มรอ", "ต้องใช้ sixski-hud v2.9.0 ขึ้นไป", "", false),
    "chat" in t ? row("", `<span class="ic">💬</span>`, "แจ้งเตือนในแชท", "ข้อความ [HUD] หิว / กระหาย / สลบ / ฟื้น / หัก EXP", sw(t.chat, 'data-hdsw="starveChat"'), false) : "",
    row('data-hd="stEvery"', `<span class="ic">⏱</span>`, "ลดเลือดทุก", "", `<span class="v">${t.everySec} วินาที</span><span class="ch">›</span>`),
    row('data-hd="stFood"', `<span class="ic">🍗</span>`, "อาหารหมด ลดเลือดครั้งละ", "% ของเลือดเต็ม", `<span class="v">${t.foodPct}%</span><span class="ch">›</span>`),
    row('data-hd="stWater"', `<span class="ic">💧</span>`, "น้ำหมด ลดเลือดครั้งละ", "% ของเลือดเต็ม · หมดทั้งคู่ลดรวมกัน", `<span class="v">${t.waterPct}%</span><span class="ch">›</span>`),
    row('data-hd="stDown"', `<span class="ic">😵</span>`, "ล้มลงนาน", "ขยับไม่ได้ ร่ายเวทไม่ได้ · ออกเกมแล้วเวลาไม่เดิน", `<span class="v">${t.downMin} นาที</span><span class="ch">›</span>`),
    "expLoss" in t ? row('data-hd="stExp"', `<span class="ic">📉</span>`, "สลบแล้วหัก EXP", "ทุกครั้งที่ล้มสลบ · EXP ไม่พอ = หยุดที่ 0 ไม่ลดเลเวล · 0 = ไม่หัก", `<span class="v">${t.expLoss ? `${t.expLoss} EXP` : "ไม่หัก"}</span><span class="ch">›</span>`) : "",
    row('data-hd="stHp"', `<span class="ic">❤️</span>`, "ฟื้นมาพร้อมเลือด", "% ของเลือดเต็ม", `<span class="v">${t.wakeHpPct}%</span><span class="ch">›</span>`),
    row('data-hd="stNeeds"', `<span class="ic">🥖</span>`, "ฟื้นมาพร้อมอาหาร / น้ำ", "ไม่ให้ล้มซ้ำทันที", `<span class="v">${t.reviveFood} / ${t.reviveWater}</span><span class="ch">›</span>`),
    hp ? row('data-hd="stHospital"', `<span class="ic">🏥</span>`, "จุดโรงพยาบาล", `x ${Math.round(hp.x)} · y ${Math.round(hp.y)} · z ${Math.round(hp.z)} · ตั้งใหม่ด้วย /sethospital`, `<span class="v">ล้าง</span><span class="ch">›</span>`)
      : row("", `<span class="ic">🏥</span>`, "จุดโรงพยาบาล", "ยังไม่ได้ตั้ง (ฟื้นตรงที่ล้ม) · ไปยืนในห้องพยาบาลแล้วพิมพ์ /sethospital", "", false)];
}
function numberPick(title, opts, cur, unit, fn) {
  openSheet(`<h4>${esc(title)}</h4>${opts.map((v) => `<div class="op" data-pick="${v}"><div>${v}${unit}</div>${Number(cur) === v ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
    <div class="fl">หรือกำหนดเอง</div><div style="display:flex;gap:6px"><input id="np-in" class="in" value="${esc(cur)}" /><button class="btn p" data-ok>ตั้ง</button></div>`,
    (v) => { const n = v != null ? Number(v) : Number($("np-in").value); if (!Number.isFinite(n) || n < 0) { $("np-in").classList.add("bad"); return false; } fn(n); });
}
function hudPick(k) {
  const h = S.hudCfg && S.hudCfg.cfg; if (!h) return;
  const m = h.mana, u = h.hud;
  const setM = (patch, what) => emit("hdSet", { patch: { mana: patch }, what });
  if (k === "max") return numberPick("มานาเต็ม", [50, 100, 150, 200, 300], m.max, "", (n) => setM({ max: n }, `มานาเต็ม ${n}`));
  if (k === "regen") return numberPick("ฟื้นต่อวินาที", [0.5, 1, 2, 3, 5], m.regen, " ต่อวินาที", (n) => setM({ regen: n }, `มานาฟื้น ${n}/วินาที`));
  if (k === "defaultCost") return numberPick("ร่ายเวท 1 ครั้งใช้มานา (ค่ากลาง)", [5, 10, 15, 20, 30], m.defaultCost, "", (n) => setM({ defaultCost: n }, `ร่ายเวทใช้ ${n}`));
  if (k === "unblockAt") return numberPick("ร่ายได้อีกครั้งเมื่อฟื้นถึง", [5, 10, 20, 30, 50], m.unblockAt, "", (n) => setM({ unblockAt: Math.max(1, n) }, `ปลดบล็อกที่ ${n}`));
  if (k === "spells") { S.spellList = !S.spellList; return renderAll(); }
  const g = h.regen, setG = (patch, what) => emit("hdSet", { patch: { regen: patch }, what });
  if (g && k === "rgMode") return pickList("โหมดฟื้นเลือด", Object.entries(REGEN_MODE), g.mode, (v) => setG({ mode: v }, `ฟื้นเลือด: ${REGEN_MODE[v]}`));
  if (g && k === "rgRate") return numberPick("ฟื้นเลือดต่อวินาที", [0.5, 1, 2, 5, 10], g.perSec, " ต่อวินาที", (n) => setG({ perSec: Math.max(0.1, n) }, `ฟื้นเลือด ${n}/วินาที`));
  if (g && k === "rgPause") return numberPick("หยุดฟื้นหลังโดนตีกี่วินาที (0 = ไม่หยุด)", [0, 5, 10, 15, 30], g.hitPauseSec, " วินาที", (n) => setG({ hitPauseSec: n }, n ? `หยุดฟื้นหลังโดนตี ${n} วินาที` : "ฟื้นเลือดไม่หยุดตอนโดนตี"));
  if (g && k === "rgNeeds") return numberPick("ฟื้นเลือดเมื่ออาหารและน้ำมากกว่า (%) · 0 = ไม่จำกัด", [0, 10, 20, 30, 50], g.minNeedsPct, "%", (n) => setG({ minNeedsPct: Math.min(100, n) }, n ? `ฟื้นเลือดเมื่ออาหาร/น้ำ ≥ ${n}%` : "ฟื้นเลือดไม่ขึ้นกับอาหาร/น้ำ"));
  const t = h.starve, setT = (patch, what) => emit("hdSet", { patch: { starve: patch }, what });
  if (t && k === "stEvery") return numberPick("ลดเลือดทุกกี่วินาที", [5, 10, 15, 30, 60], t.everySec, " วินาที", (n) => setT({ everySec: Math.max(1, n) }, `ลดเลือดทุก ${n} วินาที`));
  if (t && k === "stFood") return numberPick("อาหารหมด ลดเลือดครั้งละ (% ของเลือดเต็ม)", [1, 2, 3, 5, 10], t.foodPct, "%", (n) => setT({ foodPct: n }, `อาหารหมดลดเลือด ${n}%`));
  if (t && k === "stWater") return numberPick("น้ำหมด ลดเลือดครั้งละ (% ของเลือดเต็ม)", [1, 2, 3, 5, 10], t.waterPct, "%", (n) => setT({ waterPct: n }, `น้ำหมดลดเลือด ${n}%`));
  if (t && k === "stDown") return numberPick("ล้มลงนานกี่นาที", [1, 3, 5, 10, 15], t.downMin, " นาที", (n) => setT({ downMin: n }, `ล้มนาน ${n} นาที`));
  if (t && k === "stExp") return numberPick("สลบ 1 ครั้งหัก EXP เท่าไร (0 = ไม่หัก)", [0, 25, 50, 100, 200], t.expLoss, " EXP", (n) => setT({ expLoss: Math.round(n) }, n ? `สลบหัก ${Math.round(n)} EXP` : "สลบไม่หัก EXP"));
  if (t && k === "stHp") return numberPick("ฟื้นมาพร้อมเลือด (% ของเลือดเต็ม)", [10, 25, 30, 50, 75, 100], t.wakeHpPct, "%", (n) => setT({ wakeHpPct: Math.max(1, Math.min(100, n)) }, `ฟื้นพร้อมเลือด ${n}%`));
  if (t && k === "stNeeds") return numberPick("ฟื้นมาพร้อมอาหารและน้ำ (อย่างละ)", [10, 20, 30, 50, 100], t.reviveFood, "", (n) => setT({ reviveFood: Math.min(100, n), reviveWater: Math.min(100, n) }, `ฟื้นพร้อมอาหาร/น้ำ ${n}`));
  if (t && k === "stHospital") return pickList("ล้างจุดโรงพยาบาล?", [["clear", "ล้าง (ฟื้นตรงที่ล้ม)"]], "", () => setT({ hospital: null }, "ล้างจุดโรงพยาบาล"));
  if (k === "layoutFromMe") return pickList("ใช้จัดวางของคุณเป็นของทุกคน?", [["me", "ใช้ ทุกคนเห็นแบบที่ฉันจัดไว้"]], "", () => emit("hdSet", { patch: { defLayoutFrom: "me" }, what: "ใช้จัดวาง HUD ของแอดมินเป็นของทุกคน" }));
  if (k === "defLayout") return pickList("ล้างจัดวางเริ่มต้นของทุกคน?", [["clear", "ล้าง กลับไปใช้ค่าของโค้ด"]], "", () => emit("hdSet", { patch: { defLayout: null }, what: "ล้างจัดวางเริ่มต้น HUD" }));
  if (k === "pos") return openSheet(`<h4>ตำแหน่ง HUD</h4>${[["bl", "↙ ล่างซ้าย"], ["tl", "↖ บนซ้าย"], ["br", "↘ ล่างขวา"], ["bc", "⬇ ล่างกลาง"]].map(([v, l]) => `<div class="op" data-pick="${v}"><div>${l}</div>${u.pos === v ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
    <div class="fl">หรือกำหนดเอง (% ของจอ · มุมซ้ายบนของ HUD)</div><div class="r2"><input id="px-in" class="in" placeholder="x %" value="${u.x}" /><input id="py-in" class="in" placeholder="y %" value="${u.y}" /></div><div class="ba"><button class="btn p" data-ok>ใช้ค่ากำหนดเอง${u.pos === "custom" ? " ✓" : ""}</button></div>`,
    (v) => { if (v != null) return emit("hdSet", { patch: { hud: { pos: v } }, what: "ตำแหน่ง HUD" }); const x = Number($("px-in").value), y = Number($("py-in").value); if (!(x >= 0 && x <= 100)) { $("px-in").classList.add("bad"); return false; } if (!(y >= 0 && y <= 100)) { $("py-in").classList.add("bad"); return false; } emit("hdSet", { patch: { hud: { pos: "custom", x, y } }, what: `ตำแหน่ง HUD x ${x}% y ${y}%` }); });
  if (k === "hotFadeSec") return pickList("แถบช่องลัดจางหายหลังใช้", [[0, "โชว์ตลอด"], ...[2, 3, 5, 8, 10, 15, 20, 30, 60].map((v) => [v, `${v} วินาที`])], u.hotFadeSec == null ? 5 : u.hotFadeSec, (v) => emit("hdSet", { patch: { hud: { hotFadeSec: Number(v) } }, what: Number(v) ? `แถบช่องลัดจางหายหลังใช้ ${v} วินาที` : "แถบช่องลัดโชว์ตลอด" }));
  if (k === "labelPct") return pickList("ขนาดชื่อเหนือหลอด", [50, 75, 100, 125, 150, 200, 250, 300].map((v) => [v, `${v}%`]), u.labelPct || 100, (v) => emit("hdSet", { patch: { hud: { labelPct: Number(v) } }, what: `ขนาดชื่อเหนือหลอด ${v}%` }));
  if (k === "scale") return pickList("ขนาด HUD", [70, 80, 90, 100, 110, 120, 140, 160].map((v) => [v, `${v}%`]), u.scale, (v) => emit("hdSet", { patch: { hud: { scale: Number(v) } }, what: `ขนาด HUD ${v}%` }));
}
function hudSpellPick(sp) {
  const m = S.hudCfg.cfg.mana;
  const cur = Object.prototype.hasOwnProperty.call(m.costs, sp) ? m.costs[sp] : null;
  openSheet(`<h4>${esc(sp)} ใช้มานาเท่าไหร่</h4>
    <div class="op" data-pick="default"><div>ใช้ค่ากลาง (${m.defaultCost})</div>${cur == null ? '<span class="ck">✓</span>' : ""}</div>
    ${[0, 5, 10, 20, 30, 50, 80].map((v) => `<div class="op" data-pick="${v}"><div>${v}${v === 0 ? " (ฟรี)" : ""}</div>${cur === v ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
    <div class="fl">หรือกำหนดเอง</div><div style="display:flex;gap:6px"><input id="sp-in" class="in" value="${cur == null ? "" : cur}" /><button class="btn p" data-ok>ตั้ง</button></div>`,
    (v) => {
      if (v === "default") return emit("hdSet", { patch: { mana: { costs: { [sp]: null } } }, what: `${sp} ใช้ค่ากลาง` });
      const n = v != null ? Number(v) : Number($("sp-in").value);
      if (!Number.isFinite(n) || n < 0) { $("sp-in").classList.add("bad"); return false; }
      emit("hdSet", { patch: { mana: { costs: { [sp]: n } } }, what: `${sp} ใช้มานา ${n}` });
    });
}

// ---------------------------------------------------------------------
// อาหาร / น้ำ: หน้าต่างเลือก
// ---------------------------------------------------------------------
const ND_ACT = [["idle", "🧍", "ยืนเฉยๆ", "ยืนอยู่กับที่"], ["walk", "🚶", "เดิน", "รวมขี่ไม้กวาด"], ["run", "🏃", "วิ่งหรือทำงาน", "วิ่ง ปลูกพืช ตกปลา จับโนม"]];
function needsPick(k) {
  const c = S.needsCfg && S.needsCfg.cfg; if (!c) return;
  if (k.startsWith("act:")) {
    const a = ND_ACT.find((x) => x[0] === k.slice(4)); if (!a || !c.activity) return;
    return pickList(`${a[2]} ลดกี่เท่า`, [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((v) => [v, v ? `${v} เท่า` : "ไม่ลดเลย"]), c.activity[a[0]], (v) => emit("ndSet", { patch: { activity: { [a[0]]: +v } }, what: `${a[2]} ลด ${v} เท่า` }));
  }
  if (k.startsWith("decay:")) {
    const st = k.slice(6), label = { food: "อาหาร", water: "น้ำ", energy: "พลังงาน" }[st];
    const cur = c.decayPerMinute[st] > 0 ? Math.round(100 / c.decayPerMinute[st]) : 0;
    return openSheet(`<h4>${label} หมดในกี่นาที (จากเต็ม)</h4>${[30, 45, 60, 70, 90, 120, 180, 240].map((v) => `<div class="op" data-pick="${v}"><div>${hm(v)}</div>${v === cur ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
      <div class="op" data-pick="0"><div>ไม่ลดเลย<small>ปิด${label}ชั่วคราว</small></div>${cur === 0 ? '<span class="ck">✓</span>' : ""}</div>
      <div class="fl">หรือกำหนดเอง (นาที)</div><div style="display:flex;gap:6px"><input id="nd-in" class="in" value="${cur || ""}" /><button class="btn p" data-ok>ตั้ง</button></div>`,
      (v) => { const m = v != null ? Number(v) : Number($("nd-in").value); if (!(m >= 0)) { $("nd-in").classList.add("bad"); return false; } emit("ndSet", { patch: { decayPerMinute: { [st]: m > 0 ? Math.round((100 / m) * 1000) / 1000 : 0 } }, what: `${label} หมดใน ${m ? hm(m) : "ไม่ลด"}` }); });
  }
  if (k === "warn") return pickList("เตือนสีเหลือง เมื่อต่ำกว่า", [20, 25, 30, 40, 50].map((v) => [v, `${v}%`]), c.warnAt, (v) => emit("ndSet", { patch: { warnAt: +v }, what: `เตือนที่ ${v}%` }));
  if (k === "crit") return pickList("วิกฤต เมื่อต่ำกว่า", [5, 10, 15, 20].map((v) => [v, `${v}%`]), c.critAt, (v) => emit("ndSet", { patch: { critAt: +v }, what: `วิกฤตที่ ${v}%` }));
  if (k === "reset") return pickList("ฟื้นขึ้นมาพร้อมค่า", [10, 20, 30, 50, 100].map((v) => [v, `${v}%`]), c.faint.resetTo, (v) => emit("ndSet", { patch: { faint: { resetTo: +v } }, what: `หมดสติแล้วฟื้นที่ ${v}%` }));
  if (k === "inf") {
    const inf = c.faint.infirmary;
    return openSheet(`<h4>ห้องพยาบาล</h4><div class="fl">พิกัดที่ตื่นขึ้นมาตอนหมดสติ</div><input id="inf-in" class="in" placeholder="x, y, z" value="${inf ? `${Math.round(inf.x)}, ${Math.round(inf.y)}, ${Math.round(inf.z)}` : ""}" />
      <div class="ba"><button class="btn" data-ok data-inf="off">ปิด (ตื่นที่เดิม)</button><button class="btn" data-ok data-inf="here">📍 ตอนนี้</button><button class="btn p" data-ok data-inf="save">บันทึก</button></div>`,
      (_, el) => {
        const a = el && el.dataset.inf;
        if (a === "here") { pendingPosField = "inf-in"; emit("getPos"); return false; }
        if (a === "off") return emit("ndSet", { patch: { faint: { infirmary: null } }, what: "ปิดห้องพยาบาล" });
        const p = parseCoords($("inf-in").value); if (!p) { $("inf-in").classList.add("bad"); return false; }
        emit("ndSet", { patch: { faint: { infirmary: p } }, what: "ตั้งห้องพยาบาล" });
      });
  }
}
function needsItem(i) {
  const c = S.needsCfg && S.needsCfg.cfg; if (!c) return;
  const it = i >= 0 ? c.items[i] : { icon: "🍞", label: "", id: "", food: 0, water: 0, energy: 0 };
  openSheet(`<h4>${i >= 0 ? "แก้" : "เพิ่ม"}ของกิน / ของดื่ม</h4>
    <div style="display:grid;grid-template-columns:64px 1fr;gap:6px"><div><div class="fl">ไอคอน</div><input id="ni-icon" class="in" maxlength="4" value="${esc(it.icon || "")}" /></div><div><div class="fl">ชื่อที่แสดง</div><input id="ni-label" class="in" maxlength="40" value="${esc(it.label)}" /></div></div>
    <div class="fl">ชื่อในคำสั่ง (/eat ชื่อนี้ · ภาษาอังกฤษ ตัวเลข _)</div><input id="ni-id" class="in" maxlength="32" value="${esc(it.id)}" placeholder="เช่น bread" />
    <div class="fl">เติมค่า (ติดลบ = ลด)</div><div class="r3"><div><div class="fl">🍗 อาหาร</div><input id="ni-food" class="in" value="${it.food}" /></div><div><div class="fl">💧 น้ำ</div><input id="ni-water" class="in" value="${it.water}" /></div><div><div class="fl">⚡ พลังงาน</div><input id="ni-energy" class="in" value="${it.energy}" /></div></div>
    <div class="ba">${i >= 0 ? `<button class="btn d" data-ok data-nidel="1">ลบ</button>` : ""}<button class="btn" data-cancel>ยกเลิก</button><button class="btn p" data-ok>บันทึก</button></div>`,
    (_, el) => {
      const items = c.items.map((x) => ({ ...x }));
      if (el && el.dataset.nidel) { items.splice(i, 1); emit("ndSet", { patch: { items }, what: `ลบ ${it.label}` }); return; }
      const id = $("ni-id").value.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
      const label = $("ni-label").value.trim();
      if (!label) { $("ni-label").classList.add("bad"); return false; }
      if (!id || items.some((x, j) => x.id === id && j !== i)) { $("ni-id").classList.add("bad"); toast(id ? "มีชื่อในคำสั่งนี้แล้ว" : "ใส่ชื่อในคำสั่ง", false); return false; }
      const nv = { id, label, icon: $("ni-icon").value.trim(), food: Number($("ni-food").value) || 0, water: Number($("ni-water").value) || 0, energy: Number($("ni-energy").value) || 0 };
      if (i >= 0) items[i] = nv; else items.push(nv);
      emit("ndSet", { patch: { items }, what: `${i >= 0 ? "แก้" : "เพิ่ม"} ${label}` });
    });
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
  S.bansCount = d.bans || 0; S.extData = {}; S.openKey = String(d.key || "home").toLowerCase();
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
onEvent("ui:tags", (t) => { if (t) { if (same("tags", t)) return; S.tags = t; if (["self", "settings"].includes(S.page)) renderAll(); } });
onEvent("ui:state", (st) => { if (same("state", st)) return; S.state = st || {}; if (["self", "overview"].includes(S.page)) renderAll(); });
onEvent("ui:playersList", (list) => { if (same("players", list)) return; S.players = Array.isArray(list) ? list : []; renderAll(); });
onEvent("ui:ranks", (d) => { S.ranks = { ...S.ranks, ...(d || {}) }; if (S.page === "ranks") renderAll(); });
onEvent("ui:data", (msg) => {
  if (!msg || !msg.kind) return;
  if (msg.kind === "ext") {
    const d = msg.data || {}, x = EXT[d.id];
    if (d.missing || d.denied) { S.extData[d.id] = null; if (S.page === "give" || uses(d.id)) renderAll(); if (S.page === d.id) { $("content").innerHTML = `<div class="empty">${d.missing ? "ไม่พบระบบนี้<br><span class=\"mu\">resource อาจยังไม่เปิด</span>" : "คุณไม่มีสิทธิ์ใช้หน้านี้"}</div>`; } return; }
    if (d.event) { if (x && x.event) { try { x.event(d.event, d.data); } catch (err) { console.error(err); } } return; }
    S.extData[d.id] = d.data;
    const redraw = !!(x && x.data && x.data(d.data) === true);
    if (redraw && S.page === d.id) renderAll();
    else if (uses(d.id) && (redraw || !EXT[S.page].strict)) (EXT[S.page].draw || renderAll)();
    if (S.page === "give" && Object.values(GIVE_EXT).includes(d.id)) renderAll();
    return;
  }
  if (msg.kind === "activity") return onActivity(msg.data);
  if (msg.kind === "hist") return histSheet(msg.data || {});
  S[msg.kind] = msg.data;
  if (msg.kind === "bans") S.bansCount = (msg.data || []).length;
  if (msg.kind === "overview" && msg.data) { S.bansCount = msg.data.bans; if (msg.data.clock) { S.clock = msg.data.clock; S.clockAt = Date.now(); } }
  if (msg.kind === "settings" && msg.data) { S.clock = msg.data; S.clockAt = Date.now(); }
  if (S.page === msg.kind || (msg.kind === "mods" && S.page === "bans") || (msg.kind === "snaps" && S.page === "ranks") || ((msg.kind === "needsCfg" || msg.kind === "hudCfg" || msg.kind === "lvTable") && S.page === "needscfg") || (msg.kind === "selfInfo" && S.page === "self") || (msg.kind === "settings" && S.page.startsWith("sc:"))) renderAll(); else renderNav();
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
  if (S.page === "overview") emit("overview");
  if (S.page === "self") emit("selfInfo");
  if (["players", "self"].includes(S.page) && /เตะ|แบน|ดึง|ฮีล|เตือน/.test(d.msg)) emit("refreshPlayers");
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
