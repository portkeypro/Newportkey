// =====================================================================
// Portkey_Props v1.6.6: หน้า 🪑 พร็อพ ในเมนู ADMIN (sixski-admin v1.8.0+)
// โหลดเข้าไปในหน้าเมนูของ sixski-admin · ทุกคำสั่งส่งไปให้เซิร์ฟ Portkey_Props ตรวจสิทธิ์อีกครั้ง
// แท็บ: 🪑 วางของ · 📋 วางแล้ว (ใกล้ตัว) · 💺 จุดนั่ง · 🎩 จุดพิธี · 🪄 ของในเกม · ⚙️ ตั้งค่า
// =====================================================================
(() => {
  const ID = "props";
  const BASE = "/Portkey_Props/ui/";
  const CAT_BASE = BASE + "catalog/";
  const SX = window.SX;
  if (!SX) { console.warn("[Portkey_Props] ต้องใช้ sixski-admin v1.8.0 ขึ้นไป"); return; }
  const { $, esc } = SX;
  const HALL = "hall";          // v1.12.0 หน้า 🏛 ห้องโถงใหญ่ ใช้ไฟล์เดียวกัน (อาหาร / ที่นั่ง / อีเวนต์)
  const isHall = () => SX.S.page === HALL;
  const pageId = () => (isHall() ? HALL : ID);
  const act = (type, data) => SX.act(pageId(), type, data);
  const PER_PAGE = 60;

  // ---------------- สถานะของหน้า ----------------
  let X = null;                 // ข้อมูลจากเซิร์ฟ
  let tab = "add";              // add | placed | seats | level | settings
  let seatGroup = "", seatSel = "", seatOrder = [], pullTok = "";   // v1.10.0 กลุ่มที่เปิดดูอยู่ · ที่นั่งที่เลือก ("*" = ทั้งกลุ่ม) · ลำดับเลขที่นั่ง (ไม่สลับระหว่างเปิดหน้า)
  let mealMore = false, mealAll = false, mealWait = false, mealCat = null, mealQ = "";   // หน้าอาหาร: กางตั้งค่าเพิ่มเติม · เปิดหน้าต่างเลือกของ
  let evId = "", evMore = false, evNew = "", pickFor = null, tbOpen = "";   // v1.12.0 อีเวนต์ที่เปิดแก้อยู่ · กางตั้งค่าเพิ่มเติม · เพิ่งสร้าง รอเซิร์ฟ · หน้าต่างเลือกของเปิดให้ใคร ("meal" / "event")
  let seatView = "";            // v1.24.0 หน้าห้องโถง: "" = ที่นั่งทั้งหมด · "tpl" = แบบที่บันทึกไว้
  let seatProp = "";            // v1.4.0 หน้าจุดนั่ง: ดูเฉพาะของพร็อพนี้ ("" = ทุกจุดใกล้ตัว)
  let src = "curated";          // curated | fav | recent | hidden | <หมวด>
  let type = -1;                // ชนิด (-1 = ทั้งหมด)
  let ccat = "";                // หมวดย่อยของ ✨ แนะนำ ("" = ทั้งหมด)
  // ✨ แนะนำ: เรียงหมวดเฟอร์นิเจอร์ / ของตกแต่งก่อน ของชิ้นเล็กท้ายสุด
  const CUR_ORDER = ["🪑", "🟫", "🗄️", "🛏️", "🕯️", "🪴", "🧵", "🖼️", "📦", "🔭", "🗿", "🏆", "📚", "✨", "🤏"];
  const curGroup = (c) => (String(c || "").startsWith("🤏") ? "🤏 ของชิ้นเล็ก" : String(c || ""));
  const curRank = (c) => { const i = CUR_ORDER.findIndex((e) => String(c || "").startsWith(e)); return i < 0 ? 50 : i; };
  let q = "", page = 0;
  let listQ = "", limit = 150;
  let qTimer = 0, lqTimer = 0;
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const flags = () => (X && X.flags) || {};
  const shortName = (p) => (p ? p.slice(p.lastIndexOf("/") + 1).split(".")[0] : "");
  const keyName = (k) => { k = String(k || ""); if (/^num\d$/.test(k)) return "Num" + k.slice(3); return k.charAt(0).toUpperCase() + k.slice(1); };

  // ---------------- รายชื่อโมเดล (โหลดทีละหมวด) ----------------
  const IDX = () => window.PKPropsIndex || { types: [], cats: [] };
  const loaded = {}, loading = {};
  function niceName(f) { return f.replace(/^(SM|BP)_/, "").replace(/^(HW|HM|HGW|Sanc|SANC|CampA|CampB|CampC|Gob|GobMine|Int|Ext)_/, "").replace(/_/g, " ").trim(); }
  function decode(id) {
    const raw = (window.PKPropsCat || {})[id];
    if (!raw) return null;
    if (Array.isArray(raw)) return raw.map((x) => ({ p: x.p, n: x.n, t: -1, d: x.c }));
    const isBp = /_bp$/.test(id);
    return raw.items.map(([di, f, t]) => {
      const dir = raw.dirs[di];
      return { p: `/Game/${dir}/${f}.${f}${isBp ? "_C" : ""}`, n: niceName(f), t, d: dir.split("/").slice(1, 3).join(" / "), bp: isBp };
    });
  }
  function loadScript(url) {
    return new Promise((resolve) => { const sc = document.createElement("script"); sc.src = url; sc.onload = () => resolve(true); sc.onerror = () => resolve(false); document.head.appendChild(sc); });
  }
  let indexReady = null;
  function loadIndex() {
    if (!indexReady) indexReady = loadScript(CAT_BASE + "index.js").then((ok) => { if (!ok) SX.toast("โหลดรายชื่อพร็อพไม่ได้ (ui/catalog)", false); return ok; });
    return indexReady;
  }
  function loadCat(id) {
    if (loaded[id]) return Promise.resolve(loaded[id]);
    if (loading[id]) return loading[id];
    const meta = IDX().cats.find((c) => c.id === id);
    if (!meta) return Promise.resolve([]);
    loading[id] = loadScript(CAT_BASE + meta.file).then((ok) => { loaded[id] = ok ? decode(id) || [] : []; if (!ok) SX.toast(`โหลดหมวด ${meta.th} ไม่ได้`, false); return loaded[id]; });
    return loading[id];
  }
  const isCat = (id) => IDX().cats.some((c) => c.id === id);
  const searching = () => q.trim().length >= 2;
  // ค้นหา = ค้นทั้งเกม (ไม่รวม BP ยกเว้นกำลังดูหมวด BP)
  function needCats() {
    if (searching()) return IDX().cats.filter((c) => !/_bp$/.test(c.id) || /_bp$/.test(src)).map((c) => c.id);
    return isCat(src) ? [src] : [];
  }
  function ensureLoaded() {
    const miss = needCats().filter((id) => !loaded[id]);
    if (!miss.length) return true;
    Promise.all(miss.map(loadCat)).then(refreshGrid);
    return false;
  }
  function nameOf(path) {
    for (const list of Object.values(loaded)) { const x = list.find((y) => y.p === path); if (x) return x.n; }
    return niceName(shortName(path));
  }
  function items() {
    const s = q.trim().toLowerCase(), F = flags();
    let base;
    if (!searching() && src === "recent") base = ((X && X.recent) || []).map((r) => ({ p: r.p, n: r.n || nameOf(r.p), t: -1, d: "ใช้ล่าสุด" }));
    else if (!searching() && (src === "fav" || src === "hidden")) base = Object.keys(F).filter((p) => F[p] === (src === "fav" ? 1 : -1)).map((p) => ({ p, n: nameOf(p), t: -1, d: shortName(p) }));
    else base = needCats().flatMap((id) => loaded[id] || []);
    const seen = new Set(), out = [];
    for (const x of base) {
      if (seen.has(x.p)) continue;
      if (type >= 0 && x.t >= 0 && x.t !== type) continue;
      if (type >= 0 && x.t < 0 && isCat(src) && !searching()) continue;
      if (src !== "hidden" && F[x.p] === -1) continue;
      if (src === "curated" && !searching() && ccat && curGroup(x.d) !== ccat) continue;
      if (s && !x.n.toLowerCase().includes(s) && !x.p.toLowerCase().includes(s)) continue;
      seen.add(x.p); out.push(x);
    }
    if (src === "curated" && !searching()) out.sort((a, b) => curRank(a.d) - curRank(b.d) || String(a.d).localeCompare(String(b.d)));
    if (src !== "recent" && src !== "hidden") out.sort((a, b) => (F[b.p] === 1) - (F[a.p] === 1));
    return out;
  }
  const typeLabel = (t) => { const T = IDX().types[t]; return T ? T[1] : ""; };
  const srcLabel = () => ({ curated: "✨ แนะนำ", fav: "⭐ โปรด", recent: "🕘 ใช้ล่าสุด", hidden: "🚫 ที่ซ่อนไว้" })[src] || ((IDX().cats.find((c) => c.id === src) || {}).th || src);

  // ---------------- วาด ----------------
  function topBar() {
    const scene = P("propsPlace") ? `<button class="btn p pp-big" data-pp="scene">🎬 โหมดฉาก</button>` : "";
    return `<div class="pp-top"><div class="t"><b>วางแล้ว ${X.total.toLocaleString()} / ${Number(X.max).toLocaleString()} ชิ้น</b>
      <div class="mu">${P("propsPlace") ? "กดของเพื่อเสกตรงหน้า · โหมดฉาก = จัดหลายชิ้นต่อกัน" : "ดู / ลบ พร็อพที่วางไว้"}</div></div>${scene}</div>`;
  }
  function tabs() {
    const T = [["add", "🪑 วางของ", P("propsPlace")], ["placed", `📋 วางแล้ว`, P("propsPlace") || P("propsDelete")], ["seats", "💺 จุดนั่ง", P("propsSeats")], ["rites", "🎩 จุดพิธี", P("propsRites")], ["level", "🪄 ของในเกม", P("propsLevel")], ["settings", "⚙️ ตั้งค่า", P("propsSettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "add";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pp="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  // หน้า 🏛 ห้องโถงใหญ่: แท็บของตัวเอง
  function hallTabs() {
    const T = [["meal", "🍽 อาหาร", P("propsMeals")], ["seats", "💺 ที่นั่ง", P("propsSeats")], ["event", "🎉 อีเวนต์", P("propsEvents")], ["tables", "🪑 โต๊ะ", P("propsEvents")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "meal";
    return `<div class="pp-chips pp-htabs">${T.map(([k, l]) => chip(tab === k, `data-pp="tab" data-v="${k}"`, l)).join("")}</div>`;
  }
  function chip(on, attrs, label) { return `<span class="pp-chip${on ? " on" : ""}" ${attrs}>${label}</span>`; }

  function gridHtml() {
    if (!IDX().cats.length) return `<div class="empty">⏳ กำลังโหลดรายชื่อ…</div>`;
    if (!ensureLoaded()) return `<div class="empty">⏳ กำลังโหลดรายชื่อ…</div>`;
    const list = items();
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    page = Math.min(page, pages - 1);
    const F = flags();
    const cards = list.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).map((x) => {
      const f = F[x.p] || 0;
      const sub = x.t >= 0 ? typeLabel(x.t) : x.d || shortName(x.p);
      return `<div class="pp-card${f === -1 ? " hid" : ""}" data-pp="new" data-p="${esc(x.p)}" data-n="${esc(x.n)}" title="${esc(x.p)}">
        <button class="pp-star${f === 1 ? " on" : ""}" data-pp="fav" data-p="${esc(x.p)}" title="⭐ โปรด">★</button>
        <div class="nm">${x.bp ? `<span class="pp-bp">BP</span>` : ""}${esc(x.n)}</div>
        <div class="sb">${esc(sub)}</div>
        <div class="ac"><button class="mini" data-pp="view" data-p="${esc(x.p)}" title="ดูตัวอย่างในเกม (เปลี่ยนชิ้นได้)">👁 ดู</button>
          <button class="mini" data-pp="hide" data-p="${esc(x.p)}" title="${f === -1 ? "เลิกซ่อน" : "ซ่อนจากรายการ (ใช้ไม่ได้)"}">${f === -1 ? "↩" : "🚫"}</button></div>
      </div>`;
    }).join("");
    const empty = src === "fav" ? "ยังไม่มีของโปรด · กด ★ ที่การ์ดเพื่อเพิ่ม" : src === "recent" ? "ยังไม่เคยวาง" : "ไม่พบ";
    const nav = list.length > PER_PAGE ? `<div class="pp-nav"><button class="btn sm" data-pp="pg" data-v="-1" ${page === 0 ? "disabled" : ""}>◀</button>
      <span class="mu">หน้า ${page + 1} / ${pages} · ${list.length.toLocaleString()} ชิ้น</span>
      <button class="btn sm" data-pp="pg" data-v="1" ${page >= pages - 1 ? "disabled" : ""}>▶</button></div>` : list.length ? `<div class="pp-nav mu">${list.length.toLocaleString()} ชิ้น</div>` : "";
    return (cards ? `<div class="pp-grid">${cards}</div>` : `<div class="empty">${empty}</div>`) + nav;
  }
  function refreshGrid() { const g = $("pp-grid-wrap"); if (g && tab === "add" && SX.S.page === ID) g.innerHTML = gridHtml(); }

  function curChips() {
    const cats = [...new Set((loaded.curated || []).map((x) => curGroup(x.d)))].sort((a, b) => curRank(a) - curRank(b) || String(a).localeCompare(String(b)));
    if (!cats.length) return "";
    return `<div class="pp-chips sm">${chip(!ccat, 'data-pp="ccat" data-v=""', "ทั้งหมด")}${cats.map((c) => chip(ccat === c, `data-pp="ccat" data-v="${esc(c)}"`, esc(c))).join("")}</div>`;
  }
  function addTab() {
    const I = IDX();
    const area = isCat(src) && src !== "curated";
    const showTypes = !["fav", "recent", "hidden", "curated"].includes(src) || searching();
    const st = X.settings || {}, k = st.keys || {};
    return `<div class="pp-search"><input id="pp-q" class="in" placeholder="🔍 ค้นหาทั้งเกม เช่น chair, table, lamp, bench" value="${esc(q)}" autocomplete="off" /></div>
      <div class="pp-chips">
        ${chip(src === "curated", 'data-pp="src" data-v="curated"', "✨ แนะนำ")}
        ${chip(src === "fav", 'data-pp="src" data-v="fav"', "⭐ โปรด")}
        ${chip(src === "recent", 'data-pp="src" data-v="recent"', `🕘 ใช้ล่าสุด${X.recent && X.recent.length ? ` <i>${X.recent.length}</i>` : ""}`)}
        ${chip(area, 'data-pp="area"', area ? `${esc(srcLabel())} ▾` : "📍 พื้นที่ ▾")}
        ${chip(src === "hidden", 'data-pp="src" data-v="hidden"', "🚫")}
      </div>
      ${src === "curated" && !searching() ? curChips() : ""}
      ${showTypes ? `<div class="pp-chips sm">${chip(type < 0, 'data-pp="type" data-v="-1"', "ทุกชนิด")}${I.types.map((t, i) => chip(type === i, `data-pp="type" data-v="${i}"`, esc(t[1]))).join("")}</div>` : ""}
      ${searching() ? `<div class="sec">ค้นทั้งเกม: “${esc(q.trim())}”</div>` : ""}
      ${/_bp$/.test(src) ? `<div class="pp-warn">⚠️ Blueprint (BP) เป็นของทดลอง บางชิ้นไม่ขึ้นหรือทำให้เกมกระตุก กด 👁 ดูก่อน</div>` : ""}
      <div id="pp-grid-wrap">${gridHtml()}</div>
      <div class="add" data-pp="custom">＋ ใส่ path โมเดลเอง</div>
      <div class="pp-help">
        <div><b>กดการ์ด</b> = เสกตรงหน้า แล้วจัดวาง (เมนูปิดให้ · เสร็จแล้วกลับมาหน้านี้)</div>
        <div>ลากลูกศร <span class="cx">X</span> <span class="cy">Y</span> <span class="cz">Z</span> = เลื่อน · <kbd>${esc(keyName(k.mode || "r"))}</kbd> = หมุน · <kbd>Shift</kbd> = ละเอียด · คลิกขวาลาก = หมุนกล้อง</div>
        <div><kbd>Enter</kbd> / <kbd>${esc(keyName(k.place || "num0"))}</kbd> วาง · <kbd>Esc</kbd> / <kbd>${esc(keyName(k.cancel || "backspace"))}</kbd> ยกเลิก · <kbd>${esc(keyName(X.key || "home"))}</kbd> เสร็จ (บันทึก)</div>
      </div>`;
  }

  function placedTab() {
    const canPlace = P("propsPlace"), canDel = P("propsDelete");
    const rows = (X.near || []).map((p) => {
      const far = p.d == null || p.d > X.rangeM;
      const where = p.other ? "อยู่คนละแผนที่" : p.d == null ? "" : `${p.d < 10 ? p.d.toFixed(1) : Math.round(p.d)} ม.`;
      return `<div class="rw pp-row">
        <span class="ic">🪑</span>
        <div class="t"><div class="a">${esc(p.name)}</div><div class="b">${esc(where)}${p.by ? ` · โดย ${esc(p.by)}` : ""} · ⟳ ${p.yaw}°${p.tilt ? " · เอียง" : ""}${p.scale !== 1 ? ` · ×${p.scale}` : ""}</div></div>
        ${canPlace ? `<button class="btn sm" data-pp="edit" data-id="${esc(p.id)}" ${far ? `title="ไกลเกิน ${X.rangeM} ม. กด 📍 ไปหาก่อน"` : ""}>✎ ย้าย</button>` : ""}
        ${P("propsSeats") ? `<button class="btn sm${p.seats ? " on" : ""}" data-pp="seatsof" data-id="${esc(p.id)}" title="จุดนั่ง">🪑${p.seats ? " " + p.seats : ""}</button>` : ""}
        <button class="btn sm" data-pp="goto" data-id="${esc(p.id)}" ${p.other ? "disabled" : ""} title="ไปหา">📍</button>
        ${canPlace ? `<button class="btn sm" data-pp="ren" data-id="${esc(p.id)}" data-n="${esc(p.name)}" title="เปลี่ยนชื่อ">✏️</button>` : ""}
        ${canDel ? `<button class="btn sm d" data-pp="del" data-id="${esc(p.id)}" data-n="${esc(p.name)}" title="ลบ">🗑</button>` : ""}
      </div>`;
    }).join("");
    const more = X.found > (X.near || []).length ? `<div class="add" data-pp="more">แสดงเพิ่ม (${(X.near || []).length} / ${X.found})</div>` : "";
    return `<div class="pp-search"><input id="pp-lq" class="in" placeholder="🔍 ค้นหาชื่อ / โมเดล / คนวาง" value="${esc(listQ)}" autocomplete="off" /></div>
      <div class="sec"><span class="grow">เรียงจากใกล้ตัว · ✎ ย้าย ได้ในระยะ ${X.rangeM} ม.</span><button class="btn sm" data-pp="reload">↻</button></div>
      ${rows || `<div class="empty">${listQ ? "ไม่พบ" : "ยังไม่ได้วางพร็อพ"}</div>`}${more}`;
  }

  // ---------------- 💺 จุดนั่ง (v1.4.0) ----------------
  const poseTh = (id) => { const p = ((X.seats && X.seats.poses) || []).find((x) => x.id === id); return p ? p.th : id; };
  const groupTh = (g) => { const x = ((X.seats && X.seats.groups) || []).find((y) => y[0] === g); return x ? x[1] : g; };
  // v1.24.0 แบบที่บันทึกไว้ (วางซ้ำทีละที่ / เป็นแถว)
  const seatViews = () => `<div class="pp-chips pp-sv">${chip(!seatView, 'data-pp="sview" data-v=""', "ที่นั่งทั้งหมด")}${chip(seatView === "tpl", 'data-pp="sview" data-v="tpl"', "แบบที่บันทึกไว้")}<span class="grow"></span>${seatView === "tpl" ? `<button class="btn sm" data-pp="tpnew">+ บันทึกจากที่นั่งที่ฉันนั่ง</button>` : `<button class="btn sm" data-pp="spull">ดึงที่นั่งในห้องนี้</button>`}</div>`;
  function tplPage(S2) {
    const L = S2.tpls || [], r = S2.row;
    const row = r ? `<div class="pp-tip">วางเป็นแถว <b>${esc(r.name)}</b> · ${r.head ? `ปักหัวแถวแล้ว เดินไปท้ายแถว แล้วกดปักท้ายแถว` : "ไปยืนหัวแถว หันหน้าไปทางที่จะนั่ง แล้วกดปักหัวแถว"}</div><div class="pp-chips"><span class="pp-chip on" data-pp="tprow" data-v="${r.head ? "tail" : "head"}">${r.head ? "ปักท้ายแถวตรงนี้ แล้ววาง" : "ปักหัวแถวตรงนี้"}</span>${r.head ? `<span class="pp-chip" data-pp="tprow" data-v="head">ปักหัวแถวใหม่</span>` : ""}<span class="pp-chip" data-pp="tprow" data-v="cancel">ยกเลิก</span></div>` : "";
    return `${seatViews()}${undoBar(S2)}${row}${L.map((t) => `<div class="rw pp-row pp-tp"><div class="t"><div class="a">${esc(t.name)}</div><div class="b">${esc(poseTh(t.pose))} · สูง ${t.lift > 0 ? "+" : ""}${Math.round(t.lift)} ซม. · ห่าง ${t.gap} ซม.</div><div class="b">${t.group === "table" ? (t.meal ? "ได้อาหาร · " : "ไม่ได้อาหาร · ") : ""}ใช้อยู่ ${t.n} ที่</div></div>
        <button class="btn sm" data-pp="tpput" data-id="${esc(t.id)}">วางทีละที่</button><button class="btn sm" data-pp="tprow" data-v="start" data-id="${esc(t.id)}">วางเป็นแถว</button><button class="btn sm" data-pp="tpedit" data-id="${esc(t.id)}">แก้</button><button class="btn sm d" data-pp="tpdel" data-id="${esc(t.id)}">ลบ</button></div>`).join("") || `<div class="empty">ยังไม่มีแบบที่บันทึกไว้ · ไปนั่งที่นั่งที่ชอบ แล้วกดบันทึก</div>`}`;
  }
  // แก้แบบ: d = ค่าที่กำลังแก้ (ยังไม่ส่งจนกดบันทึก)
  function tplSheet(d) {
    const g = ((X.seats.poses || []).find((p) => p.id === d.pose) || {}).group, n = (X.seats.tpls.find((t) => t.id === d.id) || {}).n || 0;
    const line = (l, h) => `<div class="rw pp-row"><div class="t"><div class="a">${l}</div></div>${h}</div>`, cm = (id, v) => `<span class="pp-num"><input id="${id}" class="in" inputmode="decimal" value="${esc(v)}"><i>ซม.</i></span>`;
    SX.openSheet(`<h4>แก้แบบที่นั่ง</h4><p>${n ? `ที่นั่ง ${n} ที่ที่ใช้แบบนี้จะเปลี่ยนตาม` : "ยังไม่มีที่นั่งที่ใช้แบบนี้"} · ระยะห่างใช้กับแถวที่วางใหม่</p>
      ${line("ชื่อ", `<input id="tp-name" class="in" maxlength="30" value="${esc(d.name)}">`)}${line("ท่า", `<button class="btn sm" data-pick="pose">${esc(poseTh(d.pose))} ›</button>`)}${line("ความสูงจากพื้น", cm("tp-lift", d.lift))}${line("ห่างกัน", cm("tp-gap", d.gap))}
      ${g === "table" ? line("นั่งแล้ว", `<div class="pp-chips">${[["1", "ได้อาหาร"], ["0", "ไม่ได้อาหาร"]].map(([k, l]) => `<span class="pp-chip${(d.meal ? "1" : "0") === k ? " on" : ""}" data-pick="m:${k}">${l}</span>`).join("")}</div>`) : ""}
      <div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn p" data-ok>บันทึก</button></div>`, (v) => {
      d = { ...d, name: $("tp-name").value, lift: $("tp-lift").value, gap: $("tp-gap").value };
      if (v === "pose") { tplPose(d, g); return false; }
      if (v) { tplSheet({ ...d, meal: v === "m:1" }); return false; }
      const lift = Number(d.lift), gap = Number(d.gap);
      if (!d.name.trim() || !Number.isFinite(lift) || Math.abs(lift) > 200 || !Number.isFinite(gap) || gap < 30 || gap > 500) { SX.toast(!d.name.trim() ? "ใส่ชื่อแบบก่อน" : "ความสูงใส่ได้ -200 ถึง 200 · ระยะห่าง 30 ถึง 500", false); return false; }
      act("seatTplSet", { id: d.id, name: d.name.trim(), pose: d.pose, lift, gap, meal: !!d.meal }); return true;
    });
  }
  function tplPose(d, g) {
    const S2 = X.seats;
    SX.openSheet(`<h4>เลือกท่า</h4><div class="pp-chips">${S2.groups.map(([k, l]) => `<span class="pp-chip${k === g ? " on" : ""}" data-pick="g:${k}">${esc(l)}</span>`).join("")}</div>
      ${S2.poses.filter((p) => p.group === g).map((p) => `<div class="op" data-pick="p:${p.id}"><div>${esc(p.th)}</div>${p.id === d.pose ? '<span class="ck">✓</span>' : ""}</div>`).join("")}<div class="ba"><button class="btn" data-pick="back">‹ กลับ</button></div>`, (v) => {
      if (v && v.startsWith("g:")) tplPose(d, v.slice(2)); else tplSheet(v && v.startsWith("p:") ? { ...d, pose: v.slice(2) } : d);
      return false;
    });
  }
  function seatsTab() {
    const S2 = X.seats, H = isHall();
    if (!S2) return `<div class="empty">ต้องมีสิทธิ์ จัดการจุดนั่ง</div>`;
    if (!seatProp && S2.open) return seatGroupPage(S2);
    if (H && seatView === "tpl") return tplPage(S2);
    const rows = S2.list.map((s) => `<div class="rw pp-row">
        <span class="ic">${s.propId ? "🪑" : "📍"}</span>
        <div class="t"><div class="a">${esc(poseTh(s.pose))} <span class="pp-bp blue">${esc(groupTh(s.group))}</span>${s.auto ? ` <span class="pp-bp">อัตโนมัติ</span>` : ""}${s.rite ? ` <span class="pp-bp" style="background:var(--c3c3489, #3c3489);color:var(--tcecbf6, #cecbf6)">🎩 จุดพิธี: ${esc(s.rite)}</span>` : ""}</div>
          <div class="b">${s.propId ? esc(s.prop) : "จุดนั่งลอย"}${s.d != null ? ` · ${s.d < 10 ? s.d.toFixed(1) : Math.round(s.d)} ม.` : s.other ? " · คนละแผนที่" : ""}${s.who ? ` · 🧍 ${esc(s.who)} นั่งอยู่` : ""}</div></div>
        ${S2.mine === s.id ? `<button class="btn sm d" data-pp="sstand">ลุก</button>` : `<button class="btn sm p" data-pp="stry" data-id="${esc(s.id)}" title="นั่งเลย (จากไกลได้ 30 ม.)">🧪 ลองนั่ง</button>`}
        <button class="btn sm" data-pp="spose" data-id="${esc(s.id)}" title="เลือกท่า">🎭</button>
        <button class="btn sm" data-pp="sdrag" data-id="${esc(s.id)}" title="ลากในเกม">⇆ ปรับ</button>
        <button class="btn sm" data-pp="snudge" data-id="${esc(s.id)}" title="ปรับทีละนิด">± ทีละนิด</button>
        <button class="btn sm" data-pp="scopy" data-id="${esc(s.id)}" title="คัดลอก หมวด ท่า ความสูง ไปวางจุดอื่น">📋</button>
        <button class="btn sm" data-pp="sgoto" data-id="${esc(s.id)}" ${s.other ? "disabled" : ""} title="ไปหา">📍</button>
        <button class="btn sm d" data-pp="sdel" data-id="${esc(s.id)}" title="ลบ">🗑</button>
      </div>`).join("");
    const head = seatProp
      ? `<div class="pp-tip">จุดนั่งของ <b>${esc(S2.prop || "?")}</b> · ไปยืนตรงที่จะนั่ง หันหน้าไปทางที่จะนั่งหัน แล้วกด ＋ · กด ⇆ ปรับ เพื่อลากในเกม</div>
         <div class="pp-chips"><span class="pp-chip on" data-pp="sadd" data-prop="${esc(seatProp)}">＋ จุดนั่งตรงที่ฉันยืน</span>${S2.propAuto ? `<span class="pp-chip" data-pp="sauto" data-prop="${esc(seatProp)}">🪄 จุดนั่งอัตโนมัติ</span>` : ""}<span class="pp-chip" data-pp="sall">‹ ทุกจุดใกล้ตัว</span></div>`
      : H ? seatViews()
      : `<div class="pp-tip">ผู้เล่นเข้าใกล้จุดนั่งกด<b>คลิกขวา</b>ค้างเล็งที่นั่ง ปล่อย = นั่ง · <kbd>←</kbd><kbd>→</kbd> เปลี่ยนท่า · <kbd>E</kbd> / เดิน = ลุก</div>
         <div class="pp-chips"><span class="pp-chip on" data-pp="spull">🏛 ดึงที่นั่งในห้องนี้</span><span class="pp-chip" data-pp="sadd" data-prop="">＋ ตรงที่ฉันยืน</span><span class="pp-chip" data-pp="sautoall">🪄 ให้เก้าอี้ที่วางไว้</span></div>`;
    // v1.6.11 📋 ที่คัดลอก (ใช้ร่วมกันทุกแอดมิน บันทึกไว้ในเซิร์ฟ)
    const c = S2.copy;
    const copyBar = c && !H
      ? `<div class="pp-tip">📋 ต้นแบบ: <b>${esc(poseTh(c.pose))}</b> <span class="pp-bp blue">${esc(groupTh(c.group))}</span>${c.lift ? ` · สูง ${c.lift > 0 ? "+" : ""}${Math.round(c.lift)} ซม.` : ""}<br><span style="opacity:.75">จาก ${esc(c.from)}${c.by ? ` · โดย ${esc(c.by)}` : ""}</span></div>
         <div class="pp-chips"><span class="pp-chip on" data-pp="spaste">📌 วางที่คัดลอกตรงที่ฉันยืน (จุดลอย)</span><span class="pp-chip" data-pp="scopyclr">✖ ล้างที่คัดลอก</span></div>`
      : "";
    if (seatProp) return `${head}${copyBar}<div class="sec"><span class="grow">${S2.list.length} จุด</span><button class="btn sm" data-pp="reload">↻</button></div>${rows || `<div class="empty">ยังไม่มีจุดนั่ง</div>`}`;
    const show = H ? S2.clusters.filter((g) => g.group === "table") : S2.clusters;   // ห้องโถง: เฉพาะโต๊ะอาหาร (ที่นั่งแบบอื่นอยู่หน้าพร็อพ)
    const groups = show.map((c) => `<div class="rw pp-row"><span class="ic">${groupTh(c.group).split(" ")[0]}</span>
        <div class="t"><div class="a">${esc(groupTh(c.group).split(" ").slice(1).join(" "))}</div><div class="b">${c.n} ที่ · ${c.d == null ? "คนละแผนที่" : `ใกล้สุด ${m1(c.d)} ม.`}</div></div>
        ${mealSwitch(c)}<button class="btn sm" data-pp="sgoto" data-id="${esc(c.id)}" ${c.d == null ? "disabled" : ""}>📍 ไปหา</button><button class="btn sm" data-pp="sgrp" data-id="${esc(c.id)}">ดูทีละที่ ›</button></div>`).join("");
    return `${head}${undoBar(S2)}${copyBar}<div class="sec"><span class="grow">${show.length} กลุ่ม · ${H ? `โต๊ะอาหาร ${show.reduce((n, g) => n + g.n, 0)} ที่` : `ทั้งเซิร์ฟ ${S2.total} ที่`}</span><button class="btn sm" data-pp="reload">↻</button></div>${groups || `<div class="empty">ยังไม่มีจุดนั่ง</div>`}`;
  }
  // ---------------- v1.10.0 จุดนั่งรวมกลุ่ม ----------------
  const m1 = (d) => (d < 10 ? d.toFixed(1) : Math.round(d));
  const mealSwitch = (c) => (c.meal == null ? "" : `<span class="pp-mt">${c.meal === 1 ? "ได้อาหาร" : c.meal === 0 ? "ไม่ได้อาหาร" : "ได้บางที่"}</span>${SX.sw(c.meal === 1, `data-pp="smeal" data-id="${esc(c.id)}"`)}`);
  // ยึดกลุ่มด้วยที่นั่งที่ไม่ได้เลือกอยู่ (ลบ / ย้ายที่ที่เลือกแล้ว กลุ่มที่ดูอยู่ไม่หลุด)
  const seatAnchor = (list) => { const o = list.find((x) => x.id !== seatSel) || list[0]; if (o) seatGroup = o.id; };
  const seatScroll = () => { const o = document.querySelector(".pp-sg .on"); if (o) o.scrollIntoView({ block: "nearest" }); };   // วาดใหม่แล้วช่องเลขไม่เด้งกลับบนสุด
  const undoBar = (S2) => (S2.undo ? `<div class="pp-chips"><span class="pp-chip" data-pp="sundo">↩ ย้อนกลับ: ${esc(S2.undo)}</span></div>` : "");
  function seatGroupPage(S2) {
    setTimeout(seatScroll, 0);
    const c = S2.open, by = new Map(S2.list.map((x) => [x.id, x]));
    seatOrder = seatOrder.filter((id) => by.has(id)).concat(S2.list.map((x) => x.id).filter((id) => !seatOrder.includes(id)));
    if (seatSel !== "*" && !by.has(seatSel)) seatSel = seatOrder[0];
    seatAnchor(S2.list);
    const all = seatSel === "*", x = by.get(seatSel), id = all ? "*" : esc(seatSel);
    const btns = all
      ? `<button class="btn sm" data-pp="spose" data-id="*">🎭 ท่า</button><button class="btn sm" data-pp="snudge" data-id="*">⇆ ปรับ</button><button class="btn sm d" data-pp="sdel" data-id="*">🗑</button>`
      : `${S2.mine === seatSel ? `<button class="btn sm d" data-pp="sstand">ลุก</button>` : `<button class="btn sm p" data-pp="stry" data-id="${id}">🧪 ลองนั่ง</button>`}<button class="btn sm" data-pp="spose" data-id="${id}">🎭 ท่า</button><button class="btn sm" data-pp="sdrag" data-id="${id}" title="ลากในเกม">⇆ ปรับ</button><button class="btn sm" data-pp="snudge" data-id="${id}">± ทีละนิด</button><button class="btn sm" data-pp="scopy" data-id="${id}" title="คัดลอก หมวด ท่า ความสูง ไปวางจุดอื่น">📋</button><button class="btn sm" data-pp="sgoto" data-id="${id}" ${x.other ? "disabled" : ""} title="ไปหา">📍</button><button class="btn sm d" data-pp="sdel" data-id="${id}" title="ลบ">🗑</button>`;
    // v1.10.1 ที่ดึงมาจากแมพ: ปรับ 1 ที่แล้วใช้กับแบบเดียวกัน
    const pulled = S2.list.filter((y) => y.pull).length, like = !all && x.pull ? (S2.like || {})[seatSel] || 1 : 0;
    const pullRow = all
      ? (pulled ? `<div class="rw pp-row"><div class="t"><div class="a">🏛 ดึงมาจากแมพ ${pulled} ที่</div><div class="b">ที่วางเอง ${S2.list.length - pulled} ที่ ไม่โดนลบ</div></div><button class="btn sm d" data-pp="spdel" data-id="${esc(S2.list.find((y) => y.pull).id)}" data-n="${pulled}">🗑 ลบเฉพาะที่ดึงมา</button></div>` : "")
      : x.pull ? `<div class="rw pp-row"><div class="t"><div class="a">🏛 ดึงมาจากแมพ · แบบเดียวกัน ${like} ที่</div><div class="b">${x.pull === 2 ? "ปรับแล้ว · ปรับใหม่แล้วกดอีกครั้งได้" : "กด ⇆ ปรับ ลากให้ตรงเบาะ แล้วกดใช้กับทั้งหมด"}</div></div><button class="btn sm p" data-pp="spfix" data-id="${id}">✔ ใช้กับทั้ง ${like} ที่</button><button class="btn sm d" data-pp="spdel" data-like="1" data-id="${id}" data-n="${like}" title="ลบแบบนี้ทั้งหมด">🗑</button></div>` : "";
    return `${undoBar(S2)}<div class="rw pp-row"><button class="btn sm" data-pp="sback">‹ กลับ</button><div class="t"><div class="a">${esc(groupTh(c.group))}</div><div class="b">${c.n} ที่</div></div>${mealSwitch(c)}</div>
      <div class="pp-sg"><button class="all${all ? " on" : ""}" data-pp="ssel" data-id="*">ทั้งกลุ่ม</button>${seatOrder.map((k, i) => `<button class="${k === seatSel ? "on" : ""}${by.get(k).who ? " pp-who" : ""}${by.get(k).pull === 1 ? " pp-raw" : ""}" data-pp="ssel" data-id="${esc(k)}">${i + 1}</button>`).join("")}</div>
      <div class="rw pp-row"><div class="t"><div class="a">${all ? `ทั้งกลุ่ม ${c.n} ที่` : `ที่ ${seatOrder.indexOf(seatSel) + 1} · ${esc(poseTh(x.pose))}`}</div>
        <div class="b">${all ? "เปลี่ยนพร้อมกันทุกที่" : `${x.d == null ? "คนละแผนที่" : `ห่าง ${m1(x.d)} ม.`}${x.prop ? ` · ${esc(x.prop)}` : ""}${x.rite ? ` · 🎩 ${esc(x.rite)}` : ""}${x.who ? ` · 🧍 ${esc(x.who)}` : ""}`}</div></div>${btns}</div>${pullRow}`;
  }
  // 🏛 ดึงที่นั่งของแมพ: เลือกระยะ + หมวด
  function pullSheet(p, r, g) {
    if (p.err || !p.r.length) return SX.openSheet(`<h4>ดึงที่นั่งในห้องนี้</h4><p>${p.err ? `อ่านเก้าอี้จากเกมไม่ได้: ${esc(p.err)}` : p.dup ? `มีครบแล้ว ${p.dup} ที่ ไม่มีที่ใหม่ให้เพิ่ม${p.tagged ? `<br>จำได้แล้วว่า ${p.tagged} ที่ดึงมาจากแมพ เปิดดูทีละที่แล้วปรับได้เลย` : ""}` : "ไม่พบเก้าอี้ของแมพรอบตัว ลองยืนใกล้โต๊ะกว่านี้"}</p><div class="ba"><button class="btn p" data-cancel>ปิด</button></div>`);
    r = r || (p.r.find(([m]) => m >= 20) || p.r[p.r.length - 1])[0]; g = g || "table";
    const n = p.r.find(([m]) => m === r)[1];
    SX.openSheet(`<h4>ดึงที่นั่งในห้องนี้</h4><p>ระยะรอบตัว</p><div class="pp-chips">${p.r.map(([m, k]) => `<span class="pp-chip${m === r ? " on" : ""}" data-pick="r:${m}">${m} ม. · ${k} ที่</span>`).join("")}</div>
      <p>เป็นที่นั่งแบบไหน</p><div class="pp-chips">${X.seats.groups.filter(([k]) => k !== "lean").map(([k, l]) => `<span class="pp-chip${k === g ? " on" : ""}" data-pick="g:${k}">${esc(l)}</span>`).join("")}</div>
      ${p.dup ? `<p>มีอยู่แล้ว ${p.dup} ที่ ไม่เพิ่มซ้ำ${p.tagged ? ` · จำได้แล้วว่า ${p.tagged} ที่ดึงมาจากแมพ` : ""}</p>` : ""}${p.full ? "<p>เก้าอี้เยอะมาก เกมให้อ่านได้ครั้งละ 500 ที่ใกล้ตัว</p>" : ""}
      <div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn p" data-ok>เพิ่ม ${n} ที่</button></div>`, (v) => {
      if (v == null) { act("seatPull", { tok: p.tok, r, group: g }); return true; }
      const [k, x] = v.split(":"); pullSheet(p, k === "r" ? Number(x) : r, k === "g" ? x : g); return false;
    });
  }
  let nudgeStep = 5;
  function nudgeSheet(id) {
    const b = (v, l) => `<button class="btn" data-pick="${v}">${l}</button>`;
    SX.openSheet(`<h4>ปรับจุดนั่ง</h4><p>${id === "*" ? "ขยับทุกที่ในกลุ่มพร้อมกัน ตามทิศที่แต่ละที่หัน · นั่งอยู่ที่ไหนสักที่แล้วปรับ จะเห็นผลทันที" : "กด 🧪 ลองนั่งก่อน แล้วปรับขณะนั่งอยู่ จะเห็นผลทันที"}</p>
      <div class="pp-chips">${[1, 5, 10, 25].map((n) => `<span class="pp-chip${nudgeStep === n ? " on" : ""}" data-pick="st:${n}">${n} ซม.</span>`).join("")}</div>
      <div class="pp-pad">
        <span></span>${b("x:1", "⬆ หน้า")}<span></span>
        ${b("y:-1", "⬅ ซ้าย")}${id === "*" ? "<span></span>" : b("try", "🧪")}${b("y:1", "ขวา ➡")}
        <span></span>${b("x:-1", "⬇ หลัง")}<span></span>
      </div>
      <div class="pp-pad">${b("z:1", "⤒ สูงขึ้น")}${b("z:-1", "⤓ ต่ำลง")}${id === "*" ? "<span></span>" : b("here", "📍 ตรงที่ยืน")}
        ${b("r:-15", "⟲ 15°")}${b("r:15", "⟳ 15°")}${b("r:180", "↻ กลับหลัง")}</div>
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v.startsWith("st:")) { nudgeStep = Number(v.slice(3)); nudgeSheet(id); return false; }
      if (v === "try") { act("seatTry", { id }); return false; }
      if (v === "here") { act("seatHere", { id }); return false; }
      const [k, n] = v.split(":"), m = Number(n);
      const send = (o) => (id === "*" ? act("seatGroup", { id: seatGroup, nudge: o }) : act("seatNudge", { id, ...o }));
      send({ dx: k === "x" ? m * nudgeStep : 0, dy: k === "y" ? m * nudgeStep : 0, dz: k === "z" ? m * nudgeStep : 0, dyaw: k === "r" ? m : 0 });
      return false;
    });
  }
  function poseSheet(id, g) {
    const S2 = X.seats, whole = id === "*", s = whole ? S2.list[0] : S2.list.find((x) => x.id === id); if (!s) return;
    g = g || s.group;
    SX.openSheet(`<h4>${whole ? "เลือกท่าของทั้งกลุ่ม" : "เลือกท่าของจุดนี้"}</h4><p>ผู้เล่นกด ← → เปลี่ยนได้เฉพาะท่าในกลุ่มเดียวกัน</p>
      <div class="pp-chips">${S2.groups.map(([k, l]) => `<span class="pp-chip${k === g ? " on" : ""}" data-pick="g:${k}">${esc(l)}</span>`).join("")}</div>
      ${S2.poses.filter((p) => p.group === g).map((p) => `<div class="op" data-pick="p:${p.id}"><div>${esc(p.th)}</div>${p.id === s.pose ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
      <div class="ba"><button class="btn" data-cancel>ปิด</button></div>`, (v) => {
      if (v == null) return false;
      if (v.startsWith("g:")) { poseSheet(id, v.slice(2)); return false; }
      if (whole) { act("seatGroup", { id: seatGroup, pose: v.slice(2) }); return; }
      act("seatSet", { id, pose: v.slice(2) });
      if (S2.mine === id) act("seatTry", { id, pose: v.slice(2) });
    });
  }

  // ---------------- v1.10.0 🍽 อาหารในห้องโถง ----------------
  const bagImg = (v) => (/^(https?:|\/|data:|fw:)/.test(v) ? v : typeof window.PKBagImg === "function" ? window.PKBagImg(v) : `/Portkey_Bag/ui/${v}`);
  const itemPic = (x) => (x.image ? `<img src="${esc(bagImg(x.image))}" alt="" loading="lazy" data-ppfb="${esc(x.icon || "📦")}">` : `<span class="gi-ic">${esc(x.icon || "📦")}</span>`);
  document.addEventListener("error", (e) => { const im = e.target; if (!im || !im.matches || !im.matches("img[data-ppfb]")) return; const n = document.createElement("span"); n.className = "gi-ic"; n.textContent = im.dataset.ppfb; im.replaceWith(n); }, true);
  const MEAL_NUM = { first: ["⏱", "ชิ้นแรกเมื่อนั่งครบ", "นาที", 0.5, 60], every: ["🔁", "ชิ้นต่อไปทุก", "นาที", 0.5, 60], max: ["🧺", "มื้อละไม่เกิน", "ชิ้น", 1, 20] };
  const mealNum = (k, v) => { const [, , , lo, hi] = MEAL_NUM[k]; v = Number(v); if (!Number.isFinite(v) || v < lo || v > hi) { SX.toast(`ใส่ได้ ${lo}–${hi}`, false); return SX.renderAll(); } act("mealSet", { [k]: k === "max" ? Math.round(v) : v }); };
  function mealTab() {
    const M = X.meal;
    if (!M) return `<div class="empty">ต้องมีสิทธิ์ ตั้งค่าอาหารในห้องโถง</div>`;
    const last = Math.round((M.first + (M.max - 1) * M.every) * 10) / 10;
    const short = Math.min(...M.times.map((t) => t.long));      // มื้อที่สั้นกว่า (นาทีจริง)
    const why = !M.bag ? "ไม่พบ Portkey_Bag" : !M.seats ? "ยังไม่มีที่นั่งแบบโต๊ะอาหาร · เพิ่มในแท็บที่นั่ง" : !M.items.length ? "ยังไม่ได้เลือกของที่สุ่ม" : "";
    const num = ([k, [ic, name, unit]]) => `<div class="rw pp-row"><span class="ic">${ic}</span><div class="t"><div class="a">${name}</div></div><span class="pp-num"><button class="btn sm" data-pp="mlstep" data-k="${k}" data-v="-1">−</button><input id="ml-${k}" class="in" data-keep="no" inputmode="decimal" value="${M[k]}"><button class="btn sm" data-pp="mlstep" data-k="${k}" data-v="1">＋</button><i>${unit}</i></span></div>`;
    const box = (t, k) => `<input id="ml-${k}-${t.id}" class="in pp-evt" data-keep="no" value="${t[k]}" maxlength="5">`;
    const time = (t) => `<div class="rw pp-row"><span class="ic">${t.id === "breakfast" ? "🌅" : "🌙"}</span><div class="t"><div class="a">${esc(t.name)}</div><div class="b">เวลาในเกม · ยาว ${t.long} นาทีจริง</div></div><span class="pp-num">${box(t, "from")}<b>–</b>${box(t, "to")}</span></div>`;
    return `${SX.row("", `<span class="ic">🍽</span>`, "แจกอาหารในห้องโถง", `${M.open ? `ตอนนี้${esc(M.open)}` : "ไม่ใช่เวลาอาหาร"} · ${esc(M.now || "?")}`, SX.sw(M.on, 'data-pp="mlon"'), false)}
      ${why ? `<div class="pp-warn">⚠️ ${esc(why)}</div>` : ""}${X.tablesOut ? `<div class="pp-warn">⚠️ โต๊ะถูกเก็บอยู่ ผู้เล่นนั่งโต๊ะที่เก็บไม่ได้</div>` : ""}
      ${SX.row("", `<span class="ic">🍗</span>`, "อาหารบนโต๊ะตามเวลามื้อ", M.food ? "ขึ้นเฉพาะมื้อเช้าและมื้อเย็น · โต๊ะห้องครัวเปลี่ยนด้วย" : "ใช้เวลาของเกม 6:00–20:00", SX.sw(M.food, 'data-pp="mlfood"'), false)}
      ${M.food ? `<div class="rw pp-row"><span class="ic">🍽</span><div class="t"><div class="a">นอกเวลามื้อเหลือ</div></div><div class="pp-chips">${[["none", "โต๊ะกับผ้าคลุม"], ["prep", "จานกับแก้วเปล่า"]].map(([k, l]) => chip(M.idle === k, `data-pp="mlidle" data-v="${k}"`, l)).join("")}</div></div>
      ${SX.row("", `<span class="ic">👻</span>`, "ซ่อนนักเรียนนอกเวลามื้อ", M.seatHide && M.npcNeeds ? (M.npcNeeds === "zone" ? "⚠️ ยังไม่ได้ปักขอบเขตห้อง (แท็บอีเวนต์)" : "⚠️ ต้องใช้ Portkey_NPC 1.7.0") : M.seatHide ? "ห้องโถงไม่มี NPC จนกว่าจะถึงมื้อ · ที่อื่นปกติ" : "NPC มานั่งตามเวลาของเกม", SX.sw(M.seatHide, 'data-pp="mlseat"'), false)}` : ""}
      <div class="sec h">ของที่สุ่ม</div>
      <div class="pp-mg">${M.items.map((x) => `<button class="gi on" data-pp="mladd" title="${esc(x.label)}">${itemPic(x)}<span>${esc(x.label)}</span></button>`).join("")}<button class="gi add" data-pp="mladd"><span class="gi-ic">＋</span><span>เลือกของ</span></button></div>
      ${SX.row('data-pp="mlrec"', `<span class="ic">✨</span>`, "สร้างของแจกที่แนะนำ", "น้ำ 3 อย่าง อาหาร 2 อย่าง เพิ่มชิ้นละ 20 · ขายในตลาดกลางไม่ได้", "›")}
      ${SX.row('data-pp="mlmore"', `<span class="ic">⚙️</span>`, "ตั้งค่าเพิ่มเติม", `นั่งครบ ${last} นาที ได้ครบ ${M.max} ชิ้น · ${M.times.map((t) => `${esc(t.name)} ${t.from}–${t.to}`).join(" · ")}${last > short ? " · ⚠️ เกินเวลามื้อ" : ""}`, mealMore ? "▴" : "▾")}
      ${mealMore ? M.times.map(time).join("") + Object.entries(MEAL_NUM).map(num).join("") : ""}`;
  }
  // หน้าต่างจิ้มรูปเลือกของ (หมวดเดียวกับในกระเป๋า · จิ้มแล้วบันทึกเลย) · ใช้ทั้งของที่สุ่มและรางวัลอีเวนต์
  const PICK = {
    meal: { title: "เลือกของที่สุ่ม", src: () => X.meal, box: () => X.meal, send: (id, on) => act("mealItem", { id, on }) },
    event: { title: "เลือกรางวัล", src: () => X.hall, box: () => evOpen(), send: (item, on) => act("hallItem", { id: evId, item, on }) },
  };
  const pickOn = () => ((pickFor && PICK[pickFor].box()) || { items: [] }).items;
  const pickAll = () => { const M = pickFor && PICK[pickFor].src(); return (M && M.all) || []; };
  function mealGrid() {
    const on = new Set(pickOn().map((x) => x.id)), t = mealQ.trim().toLowerCase();
    const hit = pickAll().filter((x) => (t ? `${x.label} ${x.id}`.toLowerCase().includes(t) : !mealCat || x.cat === mealCat));
    return hit.slice(0, 200).map((x) => `<button class="gi${on.has(x.id) ? " on" : ""}" data-pick="i:${esc(x.id)}" title="${esc(x.id)}">${on.has(x.id) ? '<b class="ck">✓</b>' : ""}${itemPic(x)}<span>${esc(x.label)}</span></button>`).join("") || `<div class="empty">ไม่พบไอเทม</div>`;
  }
  const mealCats = () => { const has = new Set(pickAll().map((x) => x.cat)); return [["", "ทั้งหมด"]].concat((PICK[pickFor].src().cats || []).filter((c) => has.has(c.id)).map((c) => [c.id, `${c.icon || ""} ${c.label}`.trim()])); };
  const mealCatHtml = () => mealCats().map(([k, l]) => `<span class="pp-chip${!mealQ.trim() && k === mealCat ? " on" : ""}" data-pick="c:${esc(k)}">${esc(l)}</span>`).join("");
  function mealSheetDraw() {
    const g = $("ml-grid"); if (!g) return;
    g.innerHTML = mealGrid(); $("ml-cats").innerHTML = mealCatHtml(); $("ml-done").textContent = `เสร็จ (${pickOn().length})`;
  }
  function pickOpen(who) { pickFor = who; mealAll = mealWait = true; mealQ = ""; SX.get(pageId()); }   // ข้อมูลมาแล้วเปิดหน้าต่าง (ดู data)
  function mealSheet() {
    if (mealCat === null) { const ids = mealCats().map((c) => c[0]); mealCat = ids.includes("food") ? "food" : ""; }
    SX.openSheet(`<h4>${PICK[pickFor].title}</h4><div class="pp-chips" id="ml-cats"></div><input id="ml-q" class="in" data-keep="no" placeholder="🔍 ค้นหาไอเทม" autocomplete="off"><div class="pp-mg pick" id="ml-grid"></div><div class="ba"><button class="btn p" id="ml-done" data-cancel></button></div>`, (v) => {
      if (v == null) return false;
      if (v.startsWith("c:")) { mealCat = v.slice(2); mealQ = ""; $("ml-q").value = ""; mealSheetDraw(); return false; }
      const id = v.slice(2), B = PICK[pickFor].box(); if (!B) return false;
      const on = !B.items.some((x) => x.id === id);
      B.items = on ? B.items.concat(pickAll().filter((x) => x.id === id)) : B.items.filter((x) => x.id !== id);   // แสดงผลทันที เซิร์ฟยืนยันตามมา
      mealSheetDraw(); PICK[pickFor].send(id, on); return false;
    });
    $("sheet-box").classList.add("wide");
    $("ml-q").addEventListener("input", (e) => { mealQ = e.target.value; mealSheetDraw(); });
    mealSheetDraw();
  }

  // ---------------- v1.12.0 🎉 อีเวนต์ในห้องโถงใหญ่ ----------------
  const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"], DAY_S = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
  const NEED = [["table", "🍽 นั่งโต๊ะอาหาร"], ["room", "🏛 อยู่ในห้อง"], ["dance", "💃 เต้นในห้อง"]];
  const FLAGS = [["", "ไม่เปลี่ยน"], ["Gryffindor", "กริฟฟินดอร์"], ["Hufflepuff", "ฮัฟเฟิลพัฟ"], ["Ravenclaw", "เรเวนคลอ"], ["Slytherin", "สลิธีริน"], ["none", "ไม่แขวนธง"]];
  const EV_ICONS = ["🎉", "🎃", "🎄", "🏆", "💃", "🎂", "🍽", "🎵", "🪄", "❤️", "❄️", "🌸", "🔔", "📜", "🦉", "🎁"];
  const EV_NUM = { min: [1, 240], long: [1, 480] };
  const evOpen = () => ((X && X.hall && X.hall.list) || []).find((e) => e.id === evId) || null;
  const evWhen = (e) => (!e.when.on ? "เริ่มเอง" : `${!e.when.days.length ? "ทุกวัน" : e.when.days.length === 1 ? DAYS[e.when.days[0]] : e.when.days.map((d) => DAY_S[d]).join(" ")} ${e.when.time}`);
  const evRun = (e) => (X.hall.run && X.hall.run.id === e.id ? X.hall.run : null);
  const evLine = (e) => { const r = evRun(e); return r ? `กำลังจัด · เหลือ ${r.left} นาที · ร่วมแล้ว ${r.joined} คน${e.items.length ? ` · ได้รางวัล ${r.done} คน` : ""}` : `${evWhen(e)} · นาน ${e.long} นาที`; };
  const evBtn = (e) => (evRun(e) ? `<button class="btn sm d" data-pp="evend">จบงาน</button>` : `<button class="btn sm p" data-pp="evstart" data-id="${esc(e.id)}" ${X.hall.run ? 'disabled title="จบงานที่จัดอยู่ก่อน"' : ""}>▶ เริ่มเลย</button>`);
  const evSet = (o) => act("hallSet", { id: evId, ...o });
  function evNum(k, v) { v = Number(v); const [lo, hi] = EV_NUM[k]; if (!Number.isFinite(v) || v < lo || v > hi) { SX.toast(`ใส่ได้ ${lo}–${hi}`, false); return SX.renderAll(); } evSet({ [k]: Math.round(v) }); }
  const evStep = (e, k, ic, name, sub) => `<div class="rw pp-row"><span class="ic">${ic}</span><div class="t"><div class="a">${name}</div>${sub ? `<div class="b">${sub}</div>` : ""}</div><span class="pp-num"><button class="btn sm" data-pp="evstep" data-k="${k}" data-v="-1">−</button><input id="ev-${k}" class="in" data-keep="no" inputmode="numeric" value="${e[k]}"><button class="btn sm" data-pp="evstep" data-k="${k}" data-v="1">＋</button><i>นาที</i></span></div>`;
  function eventTab() {
    const H = X.hall;
    if (!H) return `<div class="empty">ต้องมีสิทธิ์ จัดอีเวนต์ในห้องโถง</div>`;
    const e = evOpen(); if (e) return eventPage(e, H);
    return `${H.list.map((x) => `<div class="rw pp-row"><span class="ic">${esc(x.icon)}</span><div class="t"><div class="a">${esc(x.name)}</div><div class="b">${x.why && !evRun(x) ? `⚠️ ${esc(x.why)}` : evLine(x)}</div></div>${evBtn(x)}<button class="btn sm" data-pp="evopen" data-id="${esc(x.id)}">แก้ไข ›</button></div>`).join("") || `<div class="empty">ยังไม่มีอีเวนต์</div>`}
      <div class="pp-chips pp-evadd"><span class="pp-chip on" data-pp="evnew">＋ สร้างอีเวนต์</span></div>`;
  }
  function eventPage(e, H) {
    const run = evRun(e), room = e.need !== "table", flag = (FLAGS.find((f) => f[0] === e.banner) || FLAGS[0])[1];
    const zone = !room && e.npc !== "hall" ? "" : `<div class="rw pp-row"><span class="ic">📐</span><div class="t"><div class="a">ขอบเขตห้อง</div><div class="b">${H.zone ? `ปักแล้ว ${H.zone.n} มุม · ตอนนี้คุณ${H.zone.here ? "อยู่ในห้อง" : "อยู่นอกห้อง"}` : "⚠️ ยังไม่ได้ปัก"}</div></div><button class="btn sm${H.zone ? "" : " p"}" data-pp="evzone">📍 ${H.zone ? "ปักใหม่" : "ปักมุมห้อง"}</button></div>`;
    const when = `<div class="rw pp-row"><span class="ic">📅</span><div class="t"><div class="a">เริ่มงาน</div>${e.when.on ? `<div class="b">เวลาไทย</div>` : ""}</div>${e.when.on ? `<input id="ev-time" class="in pp-evt" data-keep="no" value="${esc(e.when.time)}" maxlength="5" placeholder="20:00">` : ""}<div class="pp-chips">${chip(!e.when.on, 'data-pp="evwhen" data-v="0"', "เริ่มเอง")}${chip(e.when.on, 'data-pp="evwhen" data-v="1"', "ตามเวลา")}</div></div>
      ${e.when.on ? `<div class="pp-chips pp-evin">${chip(!e.when.days.length, 'data-pp="evday" data-v="all"', "ทุกวัน")}${DAY_S.map((d, i) => chip(e.when.days.includes(i), `data-pp="evday" data-v="${i}"`, d)).join("")}</div>` : ""}`;
    return `<div class="rw pp-row"><button class="btn sm" data-pp="evback">‹ กลับ</button><button class="btn sm" data-pp="evicon" title="เปลี่ยนไอคอน">${esc(e.icon)}</button><div class="t"><div class="a">${esc(e.name)}</div><div class="b">${run ? evLine(e) : e.why ? `⚠️ ${esc(e.why)}` : "ยังไม่เริ่ม"}</div></div><button class="btn sm" data-pp="evname" title="เปลี่ยนชื่อ">✏️</button>${evBtn(e)}</div>
      <div class="sec h">ผู้เล่นต้องทำอะไร</div>
      <div class="pp-chips">${NEED.map(([k, l]) => chip(e.need === k, `data-pp="evneed" data-v="${k}"`, l)).join("")}</div>${zone}
      <div class="sec h">รางวัล</div>
      <div class="pp-mg">${e.items.map((x) => `<button class="gi on" data-pp="evpick" title="${esc(x.label)}">${itemPic(x)}<span>${esc(x.label)}</span></button>`).join("")}<button class="gi add" data-pp="evpick"><span class="gi-ic">＋</span><span>เลือกของ</span></button></div>
      ${e.items.length < 2 ? "" : `<div class="rw pp-row"><div class="t"><div class="a">ผู้เล่นได้</div></div><div class="pp-chips">${[["all", "ครบทุกอย่าง"], ["random", "สุ่ม"]].map(([k, l]) => chip((e.pick || "all") === k, `data-pp="evget" data-v="${k}"`, l)).join("")}</div></div>
      ${e.pick === "random" ? `<div class="rw pp-row"><div class="t"><div class="a">สุ่มกี่ชิ้น</div><div class="b">โอกาสเท่ากันทุกอย่าง ไม่ได้ของซ้ำ</div></div><span class="pp-num"><button class="btn sm" data-pp="evcount" data-v="-1">−</button><b>${Math.min(e.count, e.items.length)}</b><button class="btn sm" data-pp="evcount" data-v="1">＋</button></span></div>` : ""}`}
      ${evStep(e, "min", "⏱", e.items.length ? "ได้รางวัลเมื่อร่วมครบ" : "ร่วมงานครบเมื่อ", e.min > e.long ? "⚠️ นานกว่าเวลาจัดงาน จะไม่มีใครได้" : "คนละ 1 ครั้งต่องาน")}
      <div class="sec h">ห้องระหว่างงาน</div>
      ${e.need === "table" ? "" : SX.row("", `<span class="ic">🪑</span>`, "เก็บโต๊ะ", X.hall.tables && !X.hall.tables.found ? "⚠️ ไปค้นหาโต๊ะในแท็บโต๊ะก่อน" : "จบงานแล้วคืนให้เอง", SX.sw(e.tables, 'data-pp="evtables"'), false)}
      <div class="rw pp-row"><span class="ic">👻</span><div class="t"><div class="a">ซ่อน NPC ของเกม</div><div class="b">${H.npc === false ? "⚠️ ต้องใช้ Portkey_NPC 1.7.0" : e.npc === "hall" ? "คนที่อยู่ในห้องโถงไม่เห็น NPC" : e.npc === "map" ? "ทุกคนไม่เห็น NPC ทั้งแมป" : "NPC อยู่ตามปกติ"}</div></div><div class="pp-chips">${[["", "ไม่ซ่อน"], ["hall", "ในห้องโถง"], ["map", "ทั้งแมป"]].map(([k, l]) => chip((e.npc || "") === k, `data-pp="evnpc" data-v="${k}"`, l)).join("")}</div></div>
      ${e.npc ? SX.row("", `<span class="ic">🔥</span>`, "ล้างคนนั่งให้คนที่อยู่ในห้อง", "ตอนเริ่มซ่อน จอขึ้นว่าโรงเรียนกำลังเตรียมห้องโถงใหญ่ราวครึ่งนาที แล้วกลับมาที่เดิม", SX.sw(e.sweep !== false, 'data-pp="evsweep"'), false) : ""}
      ${SX.row("", `<span class="ic">🔇</span>`, "ปิดเสียงคนในห้องโถง", e.hush !== false ? "เสียงบรรยากาศของทั้งปราสาทเงียบด้วย · จบงานแล้วกลับมาเอง" : "ได้ยินเสียงคนคุยตามเดิม", SX.sw(e.hush !== false, 'data-pp="evhush"'), false)}
      ${SX.row('data-pp="evmore"', `<span class="ic">⚙️</span>`, "ตั้งค่าเพิ่มเติม", `${evWhen(e)} · นาน ${e.long} นาที · ${e.ribbon ? "ประกาศริบบิ้นตอนเริ่ม" : "ไม่ประกาศ"} · ธงบ้าน${e.banner ? ` ${flag}` : "ไม่เปลี่ยน"}`, evMore ? "▴" : "▾")}
      ${!evMore ? "" : `${when}
      ${evStep(e, "long", "⏳", "จัดงานนาน", "")}
      ${SX.row("", `<span class="ic">🎀</span>`, "ประกาศริบบิ้นตอนเริ่ม", "ทุกคนในเซิร์ฟเห็น", SX.sw(e.ribbon, 'data-pp="evrib"'), false)}
      ${SX.row('data-pp="evflag"', `<span class="ic">🚩</span>`, "ธงบ้านหัวห้องโถงระหว่างงาน", "จบงานแล้วกลับเป็นธงเดิม", `<span class="v">${flag}</span><span class="ch">›</span>`)}
      <div class="pp-chips pp-evadd"><button class="btn sm d" data-pp="evdel">🗑 ลบอีเวนต์นี้</button></div>`}`;
  }
  function eventClick(a, d) {
    const e = evOpen();
    if (a === "evnew") { SX.askText("สร้างอีเวนต์", "", "ชื่ออีเวนต์", (v) => { if (!v) return false; evNew = `ev${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`; act("hallNew", { id: evNew, name: v }); }, { max: 40, ok: "สร้าง" }); return true; }
    if (a === "evopen") { evId = d.id; evMore = false; SX.renderAll(); return true; }
    if (a === "evback") { evId = ""; SX.renderAll(); return true; }
    if (a === "evstart") { act("hallStart", { id: d.id }); return true; }
    if (a === "evend") { SX.askText("จบงาน", "จบงานตอนนี้? คนที่ยังร่วมไม่ครบเวลาจะไม่ได้รางวัล", null, () => act("hallEnd", {}), { ok: "จบงาน", danger: true }); return true; }
    if (a === "evmore") { evMore = !evMore; SX.renderAll(); return true; }
    if (!e) return true;
    if (a === "evname") { SX.askText("เปลี่ยนชื่ออีเวนต์", "", "ชื่ออีเวนต์", (v) => { if (!v) return false; evSet({ name: v }); }, { value: e.name, max: 40, ok: "บันทึก" }); return true; }
    if (a === "evicon") { SX.openSheet(`<h4>เลือกไอคอน</h4><div class="pp-mg">${EV_ICONS.map((i) => `<button class="gi${i === e.icon ? " on" : ""}" data-pick="${i}"><span class="gi-ic">${i}</span></button>`).join("")}</div><div class="ba"><button class="btn" data-cancel>ปิด</button></div>`, (v) => { if (v == null) return false; evSet({ icon: v }); }); return true; }
    if (a === "evneed") { evSet({ need: d.v }); return true; }
    if (a === "evzone") { act("hallZone", {}); return true; }
    if (a === "evpick") { pickOpen("event"); return true; }
    if (a === "evstep") { const [lo, hi] = EV_NUM[d.k]; evNum(d.k, Math.max(lo, Math.min(hi, e[d.k] + Number(d.v)))); return true; }
    if (a === "evwhen") { evSet({ when: { on: d.v === "1" } }); return true; }
    if (a === "evday") {
      if (d.v === "all") { evSet({ when: { days: [] } }); return true; }
      const n = Number(d.v), l = e.when.days; evSet({ when: { days: l.includes(n) ? l.filter((x) => x !== n) : l.concat(n) } }); return true;
    }
    if (a === "evget") { evSet({ pick: d.v }); return true; }
    if (a === "evcount") { const n = Math.max(1, Math.min(e.items.length, Math.min(e.count, e.items.length) + Number(d.v))); if (n !== e.count) evSet({ count: n }); return true; }
    if (a === "evrib") { evSet({ ribbon: !e.ribbon }); return true; }
    if (a === "evtables") { evSet({ tables: !e.tables }); return true; }
    if (a === "evhush") { evSet({ hush: e.hush === false }); return true; }
    if (a === "evsweep") { evSet({ sweep: e.sweep === false }); return true; }
    if (a === "evnpc") { evSet({ npc: d.v }); return true; }
    if (a === "evflag") { SX.pickList("ธงบ้านระหว่างงาน", FLAGS, e.banner, (v) => evSet({ banner: v })); return true; }
    if (a === "evdel") { SX.askText("ลบอีเวนต์", `ลบ ${e.name} ? (ย้อนกลับไม่ได้)`, null, () => { act("hallDel", { id: e.id }); evId = ""; }, { ok: "ลบ", danger: true }); return true; }
    return true;
  }

  // ---------------- v1.15.0 🪑 เก็บโต๊ะ / คืนโต๊ะ ----------------
  const TB = { main: ["🪑", "โต๊ะและม้านั่ง"], top: ["🍽", "ของบนโต๊ะ"], block: ["🧱", "สิ่งกีดขวางที่มองไม่เห็น"], staff: ["🎓", "โต๊ะอาจารย์"] };
  const HOUSE_TH = [[/gryff/i, "กริฟฟินดอร์"], [/huff/i, "ฮัฟเฟิลพัฟ"], [/rav/i, "เรเวนคลอ"], [/slyth/i, "สลิธีริน"]];
  const tbName = (l) => {
    const h = HOUSE_TH.find(([r]) => r.test(l)), t = /runner|cloth/i.test(l) ? "ผ้าปูโต๊ะ" : /station/i.test(l) ? "" : /bench/i.test(l) ? "ม้านั่ง" : /chair/i.test(l) ? "เก้าอี้" : /stool/i.test(l) ? "เก้าอี้ไม่มีพนัก" : /table/i.test(l) ? "โต๊ะ" : "";
    return t ? t + (h ? h[1] : "") : niceName(l);
  };
  function tablesTab() {
    const T = X.hall && X.hall.tables, z = X.hall && X.hall.zone;
    if (!T) return `<div class="empty">ต้องมีสิทธิ์ จัดอีเวนต์ในห้องโถง</div>`;
    if (!T.api) return `<div class="empty">เซิร์ฟรุ่นนี้ซ่อนของในเกมไม่ได้</div>`;
    const zone = `<div class="rw pp-row"><span class="ic">📐</span><div class="t"><div class="a">ขอบเขตห้อง</div><div class="b">${z ? `ปักแล้ว ${z.n} มุม · ตอนนี้คุณ${z.here ? "อยู่ในห้อง" : "อยู่นอกห้อง"}` : "ปักก่อน ระบบจะได้ไม่เก็บของห้องอื่น"}</div></div><button class="btn sm${z ? "" : " p"}" data-pp="tbzone">📍 ${z ? "ปักใหม่" : "ปักมุมห้อง"}</button></div>`;
    const off = !z || !z.here || T.out || T.scanning;
    const find = `<div class="rw pp-row"><span class="ic">🔍</span><div class="t"><div class="a">ค้นหาโต๊ะ</div><div class="b">${T.scanning ? "กำลังค้นหา…" : T.out ? "คืนโต๊ะก่อนแล้วค่อยค้นหา" : z && !z.here ? "ไปยืนในห้องโถงใหญ่ก่อน" : T.found ? `เจอแล้ว ${T.found.toLocaleString()} ชิ้น` : "ยังไม่ได้ค้นหา"}</div></div><button class="btn sm${T.found || off ? "" : " p"}" data-pp="tbscan" ${off ? "disabled" : ""}>${T.found ? "ค้นหาใหม่" : "ค้นหา"}</button></div>`;
    if (!T.found) return zone + find;
    const main = `<div class="rw pp-row"><span class="ic">🪑</span><div class="t"><div class="a">${T.out ? "โต๊ะถูกเก็บอยู่" : "โต๊ะอยู่ในห้อง"}</div><div class="b">${T.event ? `เก็บระหว่าง${esc(T.event)} จบงานแล้วคืนให้เอง` : `${T.n.toLocaleString()} ชิ้นที่เลือกไว้`}</div></div>${T.out ? `<button class="btn p" data-pp="tbback">คืนโต๊ะ</button>` : `<button class="btn p" data-pp="tbout" ${T.n ? "" : "disabled"}>เก็บโต๊ะ</button>`}</div>`;
    const rows = T.groups.map((g) => {
      const on = g.kinds.filter((k) => k.on).length, open = tbOpen === g.id, [ic, name] = TB[g.id];
      return `<div class="rw pp-row" data-pp="tbopen" data-v="${g.id}"><span class="ic">${ic}</span><div class="t"><div class="a">${name}</div><div class="b">${on === g.kinds.length ? "เก็บทุกชนิด" : on ? `เก็บ ${on} จาก ${g.kinds.length} ชนิด` : "ไม่เก็บ"}</div></div>${SX.sw(on > 0, `data-pp="tbgroup" data-v="${g.id}"`)}<span class="ch">${open ? "▴" : "▾"}</span></div>${!open ? "" : g.kinds.map((k) => `<div class="rw pp-row pp-tk"><div class="t"><div class="a">${esc(tbName(k.label))}</div><div class="b">${k.n.toLocaleString()} ชิ้น · ${esc(k.label)}</div></div>${SX.sw(k.on, `data-pp="tbkind" data-id="${esc(k.id)}"`)}</div>`).join("")}`;
    }).join("");
    return `${main}<div class="sec h">เลือกว่าจะเก็บอะไร</div>${rows}<div class="sec h">ห้อง</div>${zone}${find}`;
  }
  function tablesClick(a, d, el) {
    const on = !el.classList.contains("on");
    if (a === "tbopen") { tbOpen = tbOpen === d.v ? "" : d.v; SX.renderAll(); return true; }
    if (a === "tbzone") { act("hallZone", {}); return true; }
    if (a === "tbscan") { act("tableScan", {}); return true; }
    if (a === "tbgroup") { act("tablePick", { group: d.v, on }); return true; }
    if (a === "tbkind") { act("tablePick", { id: d.id, on }); return true; }
    if (a === "tbout") { act("tableOut", {}); return true; }
    if (a === "tbback") {
      const n = X.hall.tables.people, go = () => act("tableBack", {});
      if (n) SX.askText("คืนโต๊ะ", `มีคนอยู่ในห้อง ${n} คน ใครยืนตรงที่โต๊ะอยู่อาจติดในโต๊ะ`, null, go, { ok: "คืนโต๊ะ" }); else go();
      return true;
    }
    return true;
  }

  // ---------------- v1.5.0 🎩 จุดพิธี ----------------
  const hatText = (h) => (!h || h.kind === "none" ? "ไม่มีหมวก" : h.kind === "gear" ? `ชุดเกม: ${h.gear || "(ยังไม่ใส่ GearID)"}` : (() => { const pr = ((X.rites && X.rites.presets) || []).find(([pp]) => pp === h.path); return pr ? pr[1] : `โมเดล: ${shortName(h.path)}`; })());
  function ritesTab() {
    const R = X.rites;
    if (!R) return `<div class="empty">ต้องมีสิทธิ์ จัดการจุดพิธี</div>`;
    const warn = [!R.walk ? "เซิร์ฟนี้ไม่มีคำสั่งเดินอัตโนมัติ (moveTo) · จะวาร์ปไปนั่งแทน" : "", !R.cosmetic ? "เซิร์ฟนี้ไม่มีคำสั่งใส่ของบนหัว (setCosmetic) · หมวกจะไม่ขึ้น" : ""].filter(Boolean);
    const rows = R.list.map((r) => `<div class="rw pp-row">
        <span class="ic">🎩</span>
        <div class="t"><div class="a">${esc(r.name)} <span class="pp-bp blue">นั่ง ${r.sitSec} วิ</span></div>
          <div class="b">${r.seat ? `💺 ${esc(r.seat.name)}${r.seat.d != null ? ` (ห่างจุด ${r.seat.d < 10 ? r.seat.d.toFixed(1) : Math.round(r.seat.d)} ม.)` : ""}` : `<span style="color:var(--tff9a8d, #ff9a8d)">ยังไม่ได้เลือกเก้าอี้</span>`} · ${esc(hatText(r.hat))}${r.d != null ? ` · ${r.d < 10 ? r.d.toFixed(1) : Math.round(r.d)} ม.` : " · คนละแผนที่"}${r.who ? ` · 🧍 ${esc(r.who)}` : ""}</div></div>
        <button class="btn sm p" data-pp="rtry" data-id="${esc(r.id)}" ${r.seat ? "" : "disabled"} title="เดินไปนั่งเอง (จากไกลได้ 30 ม.)">🧪 ลอง</button>
        <button class="btn sm" data-pp="redit" data-id="${esc(r.id)}" title="ตั้งค่า">✎ ตั้งค่า</button>
        <button class="btn sm" data-pp="rgoto" data-id="${esc(r.id)}" ${r.d == null ? "disabled" : ""} title="ไปที่จุด">📍</button>
        <button class="btn sm d" data-pp="rdel" data-id="${esc(r.id)}" title="ลบ">🗑</button>
      </div>`).join("");
    return `${warn.map((w) => `<div class="pp-tip" style="border-color:var(--c7a3a33, #7a3a33);color:var(--tffb3a8, #ffb3a8)">⚠️ ${esc(w)}</div>`).join("")}
      <div class="pp-tip">ผู้เล่นเข้าใกล้จุดแล้วกด <kbd>F</kbd> → เดินไปนั่งเก้าอี้ที่ผูกไว้ → หมวกหล่นลงบนหัว → นั่งครบเวลาแล้วลุกเอง (ลุก = หมวกหาย)<br>
        ไปยืนตรงที่จะให้ผู้เล่นกด F แล้วกด ＋ · ระบบผูกเก้าอี้ที่ใกล้ที่สุดให้ก่อน (เก้าอี้ต้องมีจุดนั่งในแท็บ 💺)</div>
      <div class="pp-chips"><span class="pp-chip on" data-pp="radd">＋ จุดพิธีตรงที่ฉันยืน</span>${R.mine ? `<span class="pp-chip" data-pp="sstand">ลุก (เลิกลอง)</span>` : ""}</div>
      <div class="sec"><span class="grow">${R.list.length} จุด</span><button class="btn sm" data-pp="reload">↻</button></div>
      ${rows || `<div class="empty">ยังไม่มีจุดพิธี</div>`}`;
  }
  function riteSheet(id) {
    const r = X.rites && X.rites.list.find((x) => x.id === id); if (!r) return;
    const op = (v, a, b) => `<div class="op" data-pick="${v}"><div>${a}${b ? `<small style="display:block;color:var(--t8d8d94, #8d8d94)">${b}</small>` : ""}</div><span class="ch">›</span></div>`;
    SX.openSheet(`<h4>🎩 ตั้งค่าจุดพิธี</h4>
      ${op("name", "ชื่อป้าย", esc(r.name))}
      ${op("seat", "💺 เก้าอี้ที่จะเดินไปนั่ง", r.seat ? `${esc(r.seat.name)} · ท่า ${esc(poseTh(r.seat.pose))}` : "ยังไม่ได้เลือก")}
      ${op("sec", "⏱ เวลานั่ง", `${r.sitSec} วินาที แล้วลุกเอง`)}
      ${op("hat", "🎩 หมวก", esc(hatText(r.hat)))}
      ${op("here", "📍 ย้ายจุดกด F มาตรงที่ฉันยืน", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อป้าย", "ขึ้นบนป้ายลอยตรงจุด (ภาษาไทยได้ · ไม่เกิน 30 ตัว)", r.name, (t) => { if (!t) return false; act("riteSet", { id, name: t }); }, { value: r.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "sec") { askNum("เวลานั่ง", r.sitSec, "วินาที", 3, 120, (n) => act("riteSet", { id, sitSec: Math.round(n) })); return false; }
      if (v === "here") { act("riteHere", { id }); return; }
      if (v === "hat") { hatSheet(id); return false; }
      if (v === "seat") {
        const seats = X.rites.seats || [];
        if (!seats.length) { SX.toast("ไม่มีจุดนั่งในระยะ 40 ม. จากตัวคุณ · เพิ่มจุดนั่งในแท็บ 💺 ก่อน", false); return false; }
        SX.pickList("เลือกเก้าอี้ (ใกล้ตัวคุณ)", seats.map((s2) => [s2.id, `💺 ${s2.name}`, `${s2.d < 10 ? s2.d.toFixed(1) : Math.round(s2.d)} ม. · ท่า ${poseTh(s2.pose)}`]), r.seat ? r.seat.id : "", (sid) => act("riteSet", { id, seatId: sid }));
        return false;
      }
      return false;
    });
  }
  let hatStep = 2, rotStep = 90;
  // เปิดหน้าหมวกใหม่ (ให้ค่าใหม่ขึ้น) เฉพาะตอนที่ยังเปิดหน้าหมวกของจุดนี้ค้างอยู่
  const hatAgain = (id) => setTimeout(() => { const h = document.getElementById("pp-hatsheet"), sh = document.getElementById("sheet"); if (h && h.dataset.id === id && sh && !sh.classList.contains("hidden")) hatSheet(id); }, 350);
  function hatSheet(id) {
    const r = X.rites && X.rites.list.find((x) => x.id === id); if (!r) return;
    const h = r.hat || {}, R = X.rites;
    const pick = (v, label, on) => `<div class="op" data-pick="${v}"><div>${label}</div>${on ? '<span class="ck">✓</span>' : ""}</div>`;
    const b = (v, l) => `<button class="btn" data-pick="${v}">${l}</button>`;
    const gear = R.gear && R.gear.list && R.gear.list.length ? `<div style="max-height:140px;overflow-y:auto">${R.gear.list.map((g) => pick("g:" + esc(g), esc(g), h.kind === "gear" && h.gear === g)).join("")}</div>` : "";
    SX.openSheet(`<h4 id="pp-hatsheet" data-id="${esc(id)}">🎩 หมวกของจุดนี้</h4><p>หมวกติดกับหัวตัวละคร ไม่ยุ่งกับกระเป๋าหรือชุดที่ใส่อยู่ · กด 🧪 ลองใส่ เพื่อดูบนตัวคุณ</p>
      ${R.presets.map(([pp, l], i) => pick("pre:" + i, esc(l), h.kind === "mesh" && h.path === pp)).join("")}
      ${pick("custom", `🧩 โมเดลอื่น (ใส่ path เอง)${h.kind === "mesh" && !R.presets.some(([pp]) => pp === h.path) ? ` <small style="color:var(--t8d8d94, #8d8d94)">${esc(shortName(h.path))}</small>` : ""}`, h.kind === "mesh" && !R.presets.some(([pp]) => pp === h.path))}
      ${pick("gear", `👒 หมวกของชุดในเกม (GearID)${h.kind === "gear" && h.gear ? ` <small style="color:var(--t8d8d94, #8d8d94)">${esc(h.gear)}</small>` : ""}`, h.kind === "gear")}
      ${pick("gearlist", "📥 ดึงรายชื่อหมวกที่ตัวฉันใส่ได้ (จากเกม)", false)}${gear}
      ${pick("none", "🚫 ไม่มีหมวก (เดินไปนั่งอย่างเดียว)", h.kind === "none")}
      ${h.kind === "mesh" ? `<h4 style="margin-top:12px">ตำแหน่งหมวกบนหัว <small style="color:var(--t8d8d94, #8d8d94)">หน้า ${h.ox} · ข้าง ${h.oy} · สูง ${h.oz} ซม.</small></h4>
        <div class="pp-chips">${[1, 2, 5, 10].map((n) => `<span class="pp-chip${hatStep === n ? " on" : ""}" data-pick="st:${n}">${n} ซม.</span>`).join("")}</div>
        <div class="pp-pad">${b("z:1", "⤒ สูงขึ้น")}${b("z:-1", "⤓ ต่ำลง")}${b("x:1", "⬆ หน้า")}${b("x:-1", "⬇ หลัง")}${b("y:-1", "⬅ ซ้าย")}${b("y:1", "ขวา ➡")}</div>
        <h4 style="margin-top:12px">หมุน / ขนาด <small style="color:var(--t8d8d94, #8d8d94)">ก้มเงย ${h.pitch || 0}° · หมุน ${h.yaw || 0}° · ตะแคง ${h.roll || 0}° · ขนาด ×${h.scale || 1}</small></h4>
        <p style="margin:2px 0 6px">หมวกนอนตะแคง? ลองกด ↻ ตะแคง 90° หรือ ↻ ก้ม 90° ทีละครั้งจนหมวกตั้งตรง</p>
        <div class="pp-chips">${[15, 45, 90].map((n) => `<span class="pp-chip${rotStep === n ? " on" : ""}" data-pick="rs:${n}">${n}°</span>`).join("")}</div>
        <div class="pp-pad">${b("pitch:1", "↻ ก้ม")}${b("pitch:-1", "↺ เงย")}${b("roll:1", "↻ ตะแคงขวา")}${b("roll:-1", "↺ ตะแคงซ้าย")}${b("yaw:1", "⟳ หมุนขวา")}${b("yaw:-1", "⟲ หมุนซ้าย")}</div>
        <div class="pp-pad">${b("sc:1", "＋ ใหญ่ขึ้น")}${b("sc:-1", "－ เล็กลง")}${b("rot0", "↺ ล้างการหมุน")}</div>` : ""}
      <div class="ba">${h.kind !== "none" ? `<button class="btn" data-pick="tryoff">ถอด</button><button class="btn" data-pick="try">🧪 ลองใส่</button>` : ""}<button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      const setHat = (hat) => { act("riteSet", { id, hat }); setTimeout(() => hatSheet(id), 350); };
      if (v.startsWith("pre:")) { setHat({ kind: "mesh", path: R.presets[Number(v.slice(4))][0] }); return false; }
      if (v === "none") { setHat({ kind: "none" }); return false; }
      if (v === "custom") { SX.askText("โมเดลหมวก (path)", "เช่น /Game/.../SM_Name.SM_Name (ต้องเป็นโมเดลชิ้นเดียว SM_)", "/Game/...", (t) => { if (!/^\/Game\/.+\..+$/.test(t)) { SX.toast("path ต้องเป็นแบบ /Game/.../SM_Name.SM_Name", false); return false; } setHat({ kind: "mesh", path: t }); }, { value: h.kind === "mesh" ? h.path : "", max: 300, ok: "ใช้โมเดลนี้" }); return false; }
      if (v === "gear") { SX.askText("GearID ของหมวก", "รหัสชุดของเกม (กด 📥 ดึงรายชื่อ เพื่อดูของที่ตัวคุณมี)", "GearID", (t) => { if (!t) return false; setHat({ kind: "gear", gear: t }); }, { value: h.gear || "", max: 96, ok: "ใช้หมวกนี้" }); return false; }
      if (v.startsWith("g:")) { setHat({ kind: "gear", gear: v.slice(2) }); return false; }
      if (v === "gearlist") { act("riteGearList", {}); hatAgain(id); return false; }
      if (v.startsWith("st:")) { hatStep = Number(v.slice(3)); hatSheet(id); return false; }
      if (v === "try") { act("riteHatTry", { id }); return false; }
      if (v === "tryoff") { act("riteHatTry", { id, off: true }); return false; }
      const [k, n] = v.split(":"), m = Number(n) * hatStep;
      if (v.startsWith("rs:")) { rotStep = Number(v.slice(3)); hatSheet(id); return false; }
      const wrap = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
      if (k === "pitch" || k === "yaw" || k === "roll") { const o = {}; o[k] = wrap((h[k] || 0) + Number(n) * rotStep); act("riteSet", { id, hat: o }); act("riteHatTry", { id }); hatAgain(id); return false; }
      if (k === "sc") { const sc = Math.round(Math.min(3, Math.max(0.2, (h.scale || 1) + Number(n) * 0.1)) * 100) / 100; act("riteSet", { id, hat: { scale: sc } }); act("riteHatTry", { id }); hatAgain(id); return false; }
      if (v === "rot0") { act("riteSet", { id, hat: { pitch: 0, yaw: 0, roll: 0, scale: 1 } }); act("riteHatTry", { id }); hatAgain(id); return false; }
      if (k === "x" || k === "y" || k === "z") { const o = { ox: h.ox, oy: h.oy, oz: h.oz }; o["o" + k] = Math.round((o["o" + k] + m) * 10) / 10; act("riteSet", { id, hat: o }); act("riteHatTry", { id }); hatAgain(id); return false; }
      return false;
    });
  }

  function levelTab() {
    const L = X.level;
    if (!L) return `<div class="empty">ต้องมีสิทธิ์ แก้ของในเกม</div>`;
    const nm = (v) => esc(v.name || (v.mesh ? shortName(v.mesh) : "") || v.key);
    const hid = [...L.hidden].sort((a, b) => (b.at || 0) - (a.at || 0)).map((v) => `<div class="rw"><span class="ic">🙈</span>
      <div class="t"><div class="a">${nm(v)}${v.grabbed ? ` <span class="pp-bp blue">หยิบมาแก้</span>` : ""}</div><div class="b">${esc(v.by || "")} · ${esc(v.key)}</div></div>
      ${v.x || v.y ? `<button class="btn sm" data-pp="lgoto" data-k="${esc(v.key)}">📍</button>` : ""}
      <button class="btn sm" data-pp="lshow" data-k="${esc(v.key)}" ${v.grabbed ? 'data-copy="1"' : ""}>↩ คืนค่า</button></div>`).join("");
    const nof = [...L.noF].map((v) => `<div class="rw"><span class="ic">🚪</span><div class="t"><div class="a">${nm(v)}</div><div class="b">${esc(v.by || "")}</div></div>
      <button class="btn sm" data-pp="lyesf" data-k="${esc(v.key)}">เปิดปุ่ม F คืน</button></div>`).join("");
    return `${L.api ? "" : `<div class="pp-warn">⚠️ เซิร์ฟไม่มีระบบ LevelObjects (ArcaneMP เวอร์ชันนี้อาจยังไม่รองรับ)</div>`}
      ${X.settings.levelEdit === false ? `<div class="pp-warn">⚠️ ระบบแก้ของในเกมปิดอยู่ (⚙️ ตั้งค่า) ของที่ซ่อนไว้จะกลับมาให้เห็นชั่วคราว</div>` : ""}
      <div class="pp-tip">วิธีแก้: กด <b>🎬 โหมดฉาก</b> แล้วเล็งของในเกม (กรอบฟ้า) · <kbd>X</kbd> ซ่อนสำหรับทุกคน · <kbd>G</kbd> หยิบมาแก้ (ซ่อนของเดิม เสกชิ้นเหมือนกันแทน) · 🚪 ปิดปุ่ม F</div>
      <div class="sec h"><span class="grow">🙈 ที่ซ่อน / หยิบมาแก้ (${L.hidden.length})</span>${L.hidden.length || L.noF.length ? `<button class="btn sm d" data-pp="lall">↩ คืนค่าทั้งหมด</button>` : ""}</div>
      ${hid || `<div class="empty">ยังไม่มี</div>`}
      <div class="sec h">🚪 ปิดปุ่ม F (${L.noF.length})</div>
      ${nof || `<div class="empty">ยังไม่มี</div>`}`;
  }

  const ROT = { euler: "แบบ 1: Pitch, Yaw, Roll", eulerRPY: "แบบ 2: Roll, Pitch, Yaw", quat: "แบบ 3: Quaternion" };
  function settingsTab() {
    const s = X.settings, k = s.keys || {};
    const r = (attrs, icon, a, b, v) => SX.row(attrs, `<span class="ic">${icon}</span>`, a, b, `<span class="v">${v}</span><span class="ch">›</span>`);
    return `<div class="sec h">การจัดวาง</div>
      ${r('data-pp="set" data-v="style"', "🎮", "รูปแบบการควบคุม (โหมดฉาก)", "แบบง่าย = ลากลูกศร · แบบ Blender = G / R / S", s.editStyle === "blender" ? "Blender" : "แบบง่าย")}
      ${r('data-pp="set" data-v="ahead"', "↗", "เสกห่างจากตัว", "พร็อพใหม่โผล่ตรงหน้าห่างเท่านี้", `${s.spawnAheadCm} ซม.`)}
      ${r('data-pp="set" data-v="ground"', "⬇", "ความสูงตัวละครถึงพื้น", "ใช้วางพร็อพให้ติดพื้น", `${s.groundOffsetCm} ซม.`)}
      ${r('data-pp="set" data-v="moveSteps"', "📏", "ก้าวการเลื่อน", "ตัวเลือกในแผงจัดวาง", `${s.moveSteps.join(", ")} ซม.`)}
      ${r('data-pp="set" data-v="rotSteps"', "⟳", "ก้าวการหมุน", "ตัวเลือกในแผงจัดวาง", `${s.rotSteps.join(", ")}°`)}
      ${r('data-pp="set" data-v="fine"', "🔬", "Shift ค้าง = ละเอียดขึ้น", "", `${s.fineDivisor} เท่า`)}
      <div class="sec h">ปุ่มในแผงจัดวาง</div>
      ${r('data-pp="set" data-v="k:place"', "✅", "วาง (บันทึก)", "Enter ใช้ได้เสมอ", keyName(k.place))}
      ${r('data-pp="set" data-v="k:cancel"', "↩", "ยกเลิก", "Esc ใช้ได้เสมอ", keyName(k.cancel))}
      ${r('data-pp="set" data-v="k:mode"', "🔁", "สลับ เลื่อน ↔ หมุน", "", keyName(k.mode))}
      <div class="sec h">ทั้งเซิร์ฟ</div>
      ${r('data-pp="set" data-v="max"', "📦", "จำนวนพร็อพสูงสุด", "", `${s.maxProps} ชิ้น`)}
      ${r('data-pp="set" data-v="range"', "📐", "ย้ายได้ไกลสุด", "ห่างจากจุดเริ่มย้าย / ระยะกด ✎ ย้าย", `${s.maxEditRangeM} ม.`)}
      ${r('data-pp="set" data-v="stream"', "👁", "ผู้เล่นเห็นพร็อพจากระยะ", "", `${s.streamRangeM} ม.`)}
      ${r('data-pp="set" data-v="rot"', "🧭", "วิธีส่งค่าเอียงให้เกม", "ถ้าเอียงแล้วแกนสลับ ให้ลองเปลี่ยน", ROT[s.rotationMode] || s.rotationMode)}
      <div class="sec h">💺 จุดนั่ง</div>
      ${SX.row("", `<span class="ic">🪑</span>`, "จุดนั่งอัตโนมัติ", "เก้าอี้ / ม้านั่งในหมวดแนะนำ วางแล้วนั่งได้เลย", SX.sw(s.autoSeats !== false, 'data-pp="sw" data-v="autoSeats"'), false)}
      ${r('data-pp="set" data-v="seatRange"', "📡", "ระยะคลิกขวานั่ง", "เข้าใกล้ที่นั่งเท่านี้ถึงคลิกขวานั่งได้", `${s.seatRangeCm || 150} ซม.`)}
      ${r('data-pp="set" data-v="seatFade"', "⏳", "แถบท่านั่งจางหายหลัง", "นั่ง / เปลี่ยนท่าแล้วแถบ ← → E ลุก จางหายเมื่อครบเวลา · 0 = โชว์ตลอด", s.seatBarFadeSec === 0 ? "โชว์ตลอด" : `${s.seatBarFadeSec == null ? 5 : s.seatBarFadeSec} วิ`)}
      ${SX.row(`data-nav-go="fprompt"`, `<span class="ic">🅵</span>`, "ปุ่มและระยะที่จุดพิธี", "ตั้งที่หน้าป้าย F", `<span class="ch">›</span>`)}
      ${SX.row("", `<span class="ic">📝</span>`, "log จุดพิธี", "เขียนทุกขั้นลง console เซิร์ฟ (ไว้หาสาเหตุ)", SX.sw(s.riteDebug !== false, 'data-pp="sw" data-v="riteDebug"'), false)}
      <div class="sec h">👁 ระยะมองเห็นป้าย (ทุกระบบ · มีผลทันที)</div>
      ${(() => { const L = { rite: 30, say: 40, npc: null, pet: 30, shop: 25, dun: 40, warp: 30, fade: 50, ...(s.labels || {}) }; const m = (v) => (v == null ? "ค่าเดิม (หน้าสัตว์เลี้ยง)" : `${v} ม.`);
        return [["rite", "🎩", "ป้ายจุดพิธี", "Portkey_Props"], ["pet", "🐾", "การ์ดสถานะบนหัวสัตว์", "sixski-pets v1.3.2+"], ["dun", "⚔️", "ป้ายทางเข้า / บอส ดันเจียน", "sixski-dungeon v1.0.0+"], ["warp", "🌀", "ป้ายสถานีวาร์ป", "sixski-warp v1.0.0+"]]
          .map(([k, ic, a2, b2]) => r(`data-pp="set" data-v="lb:${k}"`, ic, a2, b2, m(L[k]))).join("")
          + r('data-pp="set" data-v="lbfade"', "🌫️", "ระยะเริ่มจาง (ทุกป้าย)", "% ของระยะเห็น · 100% = ไม่จาง หายทันทีที่สุดระยะ", `${L.fade}%`)
          + r('data-pp="set" data-v="lball"', "🟰", "ใช้ระยะเดียวกันทุกป้าย", "ใส่ตัวเลขครั้งเดียว ใช้กับทุกป้าย", ""); })()}
      <div class="sec h">ของในเกม</div>
      ${SX.row("", `<span class="ic">🪄</span>`, "เปิดระบบแก้ของในเกม", "ปิด = ของที่ซ่อนไว้กลับมาให้เห็นชั่วคราว", SX.sw(s.levelEdit !== false, 'data-pp="sw" data-v="levelEdit"'), false)}
      ${SX.row("", `<span class="ic">💡</span>`, "ไฟส่องชิ้นที่เลือก", "ในโหมดฉาก (ผู้เล่นใกล้ ๆ เห็นแสงด้วย)", SX.sw(s.selectLight !== false, 'data-pp="sw" data-v="selectLight"'), false)}`;
  }

  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (isHall()) { const t = hallTabs(); return `<div class="pp">${t}${tab === "event" ? eventTab() : tab === "tables" ? tablesTab() : tab === "seats" ? seatsTab() : mealTab()}</div>`; }
    const head = tabs();   // เลือกแท็บให้ถูกก่อนวาดเนื้อหา
    const body = tab === "placed" ? placedTab() : tab === "seats" ? seatsTab() : tab === "rites" ? ritesTab() : tab === "level" ? levelTab() : tab === "settings" ? settingsTab() : addTab();
    return `<div class="pp">${topBar()}${head}${body}</div>`;
  }

  // ---------------- ตั้งค่า (หน้าต่างเลือก) ----------------
  const save = (patch) => act("settingsSave", patch);
  function askNum(title, cur, unit, lo, hi, fn) {
    SX.askText(title, `ใส่ตัวเลข ${lo}–${hi}${unit ? " " + unit : ""}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });
  }
  function askList(title, cur, unit, fn) {
    SX.askText(title, `คั่นด้วย , เช่น ${cur.join(", ")}`, cur.join(", "), (v) => { const a = String(v).split(/[,\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0); if (!a.length) { SX.toast("ใส่ตัวเลขอย่างน้อย 1 ค่า", false); return false; } fn(a); }, { value: cur.join(", "), ok: "บันทึก" });
  }
  function settingPick(v) {
    const s = X.settings;
    if (v === "style") return SX.pickList("รูปแบบการควบคุม (โหมดฉาก)", [["simple", "แบบง่าย (แนะนำ)", "ลากลูกศร X/Y/Z · R = วงหมุน · Enter วาง · Esc ยกเลิก"], ["blender", "แบบ Blender", "G / R / S + X Y Z + พิมพ์ตัวเลข"]], s.editStyle === "blender" ? "blender" : "simple", (x) => save({ editStyle: x }));
    if (v === "rot") return SX.pickList("วิธีส่งค่าเอียงให้เกม", Object.entries(ROT), s.rotationMode, (x) => save({ rotationMode: x }));
    if (v === "ahead") return askNum("เสกห่างจากตัว", s.spawnAheadCm, "ซม.", 0, 2000, (n) => save({ spawnAheadCm: n }));
    if (v === "ground") return askNum("ความสูงตัวละครถึงพื้น", s.groundOffsetCm, "ซม.", 0, 300, (n) => save({ groundOffsetCm: n }));
    if (v === "fine") return askNum("Shift ค้าง = ละเอียดขึ้นกี่เท่า", s.fineDivisor, "เท่า", 2, 100, (n) => save({ fineDivisor: n }));
    if (v === "max") return askNum("จำนวนพร็อพสูงสุดทั้งเซิร์ฟ", s.maxProps, "ชิ้น", 1, 100000, (n) => save({ maxProps: n }));
    if (v === "range") return askNum("ย้ายได้ไกลสุด", s.maxEditRangeM, "เมตร", 5, 5000, (n) => save({ maxEditRangeM: n }));
    if (v.startsWith("lb:") || v === "lbfade" || v === "lball") {
      const L = { rite: 30, say: 40, npc: null, pet: 30, shop: 25, dun: 40, warp: 30, fade: 50, ...(s.labels || {}) };
      if (v === "lbfade") return askNum("ระยะเริ่มจาง", L.fade, "% ของระยะเห็น", 0, 100, (n) => save({ labels: { fade: Math.round(n) } }));
      if (v === "lball") return askNum("ระยะเดียวกันทุกป้าย", L.rite, "เมตร", 1, 200, (n) => save({ labels: { rite: n, say: n, npc: n, pet: n, shop: n, dun: n, warp: n } }));
      const k = v.slice(3), names = { rite: "ป้ายจุดพิธี", say: "คำพูดหมวกคัดสรร", pet: "การ์ดบนหัวสัตว์", dun: "ป้ายดันเจียน", warp: "ป้ายสถานีวาร์ป" };
      return askNum(`ระยะมองเห็น: ${names[k]}`, L[k] == null ? 30 : L[k], "เมตร", 1, 200, (n) => save({ labels: { [k]: n } }));
    }
    if (v === "seatFade") return askNum("แถบท่านั่งจางหายหลัง (0 = โชว์ตลอด)", s.seatBarFadeSec == null ? 5 : s.seatBarFadeSec, "วินาที", 0, 120, (n) => save({ seatBarFadeSec: n }));
    if (v === "seatRange") return askNum("ระยะคลิกขวานั่ง", s.seatRangeCm || 150, "ซม.", 50, 500, (n) => save({ seatRangeCm: n }));
    if (v === "stream") return askNum("ผู้เล่นเห็นพร็อพจากระยะ", s.streamRangeM, "เมตร", 10, 2000, (n) => save({ streamRangeM: n }));
    if (v === "moveSteps") return askList("ก้าวการเลื่อน (ซม.)", s.moveSteps, "ซม.", (a) => save({ moveSteps: a }));
    if (v === "rotSteps") return askList("ก้าวการหมุน (องศา)", s.rotSteps, "°", (a) => save({ rotSteps: a }));
    if (v.startsWith("k:")) {
      const which = v.slice(2), cur = s.keys[which];
      return SX.askText("ตั้งปุ่ม", "ชื่อปุ่ม: a-z, 0-9, f1-f12, num0-num9, backspace, delete, insert, home, end, pageup, pagedown", cur, (x) => {
        x = String(x).trim().toLowerCase();
        if (!/^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|num[0-9]|backspace|delete|insert|home|end|pageup|pagedown|enter|space|tab)$/.test(x)) { SX.toast("ชื่อปุ่มไม่ถูกต้อง", false); return false; }
        save({ keys: { ...s.keys, [which]: x } });
      }, { value: cur, ok: "บันทึก" });
    }
  }

  // ---------------- คลิก / พิมพ์ ----------------
  function click(e) {
    const el = e.target.closest("[data-pp]");
    if (!el || el.disabled) return !!e.target.closest(".pp");
    const d = el.dataset, a = d.pp;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a.startsWith("tb")) return tablesClick(a, d, el);
    if (a === "scene") { act("sceneStart", { adminKey: X.key }); return true; }
    if (a === "src") { src = d.v; type = -1; page = 0; q = ""; SX.renderAll(); return true; }
    if (a === "area") {
      const cats = IDX().cats.filter((c) => c.id !== "curated");
      SX.pickList("เลือกพื้นที่", cats.map((c) => [c.id, c.th, `${c.n.toLocaleString()} ชิ้น`]), src, (v) => { src = v; type = -1; page = 0; q = ""; SX.renderAll(); });
      return true;
    }
    if (a === "type") { type = Number(d.v); page = 0; SX.renderAll(); return true; }
    if (a === "ccat") { ccat = d.v; page = 0; SX.renderAll(); return true; }
    if (a === "pg") { page = Math.max(0, page + Number(d.v)); refreshGrid(); const c = $("content"); if (c) c.scrollTop = 0; return true; }
    if (a === "fav") { e.stopPropagation(); const cur = flags()[d.p] || 0; act("flag", { p: d.p, v: cur === 1 ? 0 : 1 }); return true; }
    if (a === "hide") { e.stopPropagation(); const cur = flags()[d.p] || 0; act("flag", { p: d.p, v: cur === -1 ? 0 : -1 }); return true; }
    if (a === "view") {
      e.stopPropagation();
      const list = items();
      const at = Math.max(0, list.findIndex((x) => x.p === d.p));
      const from = Math.max(0, Math.min(at - 500, list.length - 1000));
      const part = list.slice(from, from + 1000);
      act("previewStart", { items: (part.length ? part : [{ p: d.p, n: nameOf(d.p) }]).map((x) => ({ p: x.p, n: x.n })), index: part.length ? at - from : 0, adminKey: X.key });
      return true;
    }
    if (a === "new") { act("newStart", { model: d.p, name: d.n, adminKey: X.key }); return true; }
    if (a === "custom") {
      SX.askText("ใส่ path โมเดลเอง", "เช่น /Game/Environment/.../SM_Name.SM_Name หรือ /Game/.../BP_Name.BP_Name_C", "/Game/...", (v) => {
        if (!/^\/Game\/.+\..+$/.test(v)) { SX.toast("path ต้องเป็นแบบ /Game/.../SM_Name.SM_Name", false); return false; }
        act("newStart", { model: v, name: shortName(v), adminKey: X.key });
      }, { ok: "🎮 วาง", max: 300 });
      return true;
    }
    if (a === "edit") { act("editStart", { id: d.id, adminKey: X.key }); return true; }
    if (a === "goto") { act("goto", { id: d.id }); return true; }
    if (a === "ren") { SX.askText("เปลี่ยนชื่อพร็อพ", "", "ชื่อใหม่", (v) => { if (!v) return false; act("rename", { id: d.id, name: v }); }, { value: d.n, max: 40, ok: "บันทึก" }); return true; }
    if (a === "del") { SX.askText("ลบพร็อพ", `ลบ ${d.n} ? (ย้อนกลับไม่ได้)`, null, () => act("remove", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "more") { limit = Math.min(2000, limit + 150); SX.get(pageId()); return true; }
    if (a === "reload") { SX.get(pageId()); return true; }
    if (a === "lshow") { SX.askText("คืนค่า", d.copy ? "คืนของเดิม และลบพร็อพชิ้นที่หยิบมาแทน?" : "คืนของชิ้นนี้ให้กลับมาในฉาก?", null, () => act("levelShow", { key: d.k, removeCopy: !!d.copy }), { ok: "คืนค่า" }); return true; }
    if (a === "lyesf") { act("levelYesF", { key: d.k }); return true; }
    if (a === "lgoto") { act("levelGoto", { key: d.k }); return true; }
    if (a === "lall") { SX.askText("คืนค่าทั้งหมด", "คืนของในเกมทั้งหมด (ลบพร็อพชิ้นที่หยิบมาแทน) และเปิดปุ่ม F คืนทุกจุด?", null, () => act("levelShowAll", { removeCopies: true }), { ok: "คืนค่าทั้งหมด", danger: true }); return true; }
    if (a === "set") { settingPick(d.v); return true; }
    // 💺 จุดนั่ง
    if (a === "seatsof") { seatProp = d.id; seatGroup = ""; tab = "seats"; SX.get(pageId()); SX.renderAll(); return true; }
    if (a === "sall") { seatProp = ""; SX.get(pageId()); return true; }
    if (a === "sadd") { act("seatAdd", { propId: d.prop || "" }); return true; }
    if (a === "sauto") { act("seatAuto", { propId: d.prop }); return true; }
    if (a === "sautoall") { SX.askText("จุดนั่งอัตโนมัติ", "ใส่จุดนั่งให้เก้าอี้ / ม้านั่ง (หมวดแนะนำ) ทุกชิ้นที่วางไว้แล้วและยังไม่มีจุดนั่ง?", null, () => act("seatAuto", { all: true }), { ok: "ใส่เลย" }); return true; }
    if (a === "stry") { act("seatTry", { id: d.id }); return true; }
    if (a === "sstand") { act("seatStand", {}); return true; }
    if (a === "spose") { poseSheet(d.id); return true; }
    if (a === "sdrag") { act("seatEdit", { id: d.id, adminKey: X.key }); return true; }
    if (a === "snudge") { nudgeSheet(d.id); return true; }
    if (a === "sgoto") { act("seatGoto", { id: d.id }); return true; }
    if (a === "scopy") { act("seatCopy", { id: d.id }); return true; }
    if (a === "spaste") { act("seatPaste", {}); return true; }
    if (a === "scopyclr") { act("seatCopyClear", {}); return true; }
    if (a === "sview") { seatView = d.v; SX.get(pageId()); SX.renderAll(); return true; }
    if (a === "tpnew") { if (!X.seats.mine) { SX.toast("ไปนั่งที่นั่งที่อยากบันทึกก่อน แล้วกดอีกครั้ง", false); return true; } SX.askText("บันทึกแบบที่นั่ง", "", "ชื่อแบบ เช่น โต๊ะยาวบ้าน", (v) => { if (!v) return false; act("seatTplNew", { name: v }); }, { max: 30, ok: "บันทึก" }); return true; }
    if (a === "tpput") { act("seatTplPut", { id: d.id }); return true; }
    if (a === "tprow") { act("seatTplRow", { op: d.v, id: d.id || "" }); return true; }
    if (a === "tpedit") { const t = X.seats.tpls.find((x) => x.id === d.id); if (t) tplSheet({ ...t }); return true; }
    if (a === "tpdel") { const t = X.seats.tpls.find((x) => x.id === d.id); if (t) SX.askText("ลบแบบที่นั่ง", `ลบแบบ ${t.name}? ที่นั่งที่วางไปแล้ว ${t.n} ที่ยังอยู่`, null, () => act("seatTplDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "spull") { act("seatScan", {}); SX.toast("กำลังอ่านเก้าอี้รอบตัว…"); return true; }
    if (a === "sgrp") { seatGroup = d.id; seatSel = ""; seatOrder = []; SX.get(pageId()); return true; }
    if (a === "sback") { seatGroup = ""; SX.get(pageId()); return true; }
    if (a === "ssel") { seatSel = d.id; SX.renderAll(); seatScroll(); return true; }
    if (a === "smeal") { act("seatGroup", { id: d.id, meal: !el.classList.contains("on") }); return true; }
    if (a === "spfix") { seatGroup = d.id; act("seatPullFix", { id: d.id }); return true; }
    if (a === "spdel") { SX.askText("ลบที่ดึงมาจากแมพ", `ลบ ${d.n} ที่? (ย้อนกลับได้)`, null, () => act("seatPullDel", { id: d.id, like: !!d.like }), { ok: "ลบ", danger: true }); return true; }
    if (a === "sundo") { act("seatUndo", {}); return true; }
    if (a === "sdel" && d.id === "*") { SX.askText("ลบทั้งกลุ่ม", `ลบที่นั่ง ${X.seats.open.n} ที่ในกลุ่มนี้? (เก้าอี้ในฉากยังอยู่)`, null, () => { act("seatGroup", { id: seatGroup, del: true }); seatGroup = ""; SX.get(pageId()); }, { ok: "ลบ", danger: true }); return true; }
    if (a === "sdel") { SX.askText("ลบจุดนั่ง", "ลบจุดนั่งนี้?", null, () => act("seatDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    // 🍽 อาหาร
    if (a === "mlon") { act("mealSet", { on: !el.classList.contains("on") }); return true; }
    if (a === "mlseat") { act("mealSet", { seatHide: !el.classList.contains("on") }); return true; }
    if (a === "mlfood") { act("mealSet", { food: !el.classList.contains("on") }); return true; }
    if (a === "mlidle") { act("mealSet", { idle: d.v }); return true; }
    if (a.startsWith("ev")) return eventClick(a, d);
    if (a === "mladd") { pickOpen("meal"); return true; }
    if (a === "mlrec") { SX.askText("สร้างของแจกที่แนะนำ", "ห้องโถงจะแจกแค่ น้ำฟักทอง ชาร้อน นมอุ่น ขนมปังปิ้ง และซุป แทนของที่เลือกไว้ตอนนี้ · ชิ้นแรกครบครึ่งนาที แล้วได้อีกทุก 1 นาที มื้อละไม่เกิน 10 ชิ้น", null, () => act("mealRec", {}), { ok: "สร้างและใช้เลย" }); return true; }
    if (a === "mlmore") { mealMore = !mealMore; SX.renderAll(); return true; }
    if (a === "mlstep") { mealNum(d.k, Math.max(MEAL_NUM[d.k][3], Math.min(MEAL_NUM[d.k][4], Math.floor(X.meal[d.k]) + Number(d.v)))); return true; }
    // 🎩 จุดพิธี
    if (a === "radd") { act("riteAdd", {}); return true; }
    if (a === "rtry") { act("riteTry", { id: d.id }); return true; }
    if (a === "redit") { riteSheet(d.id); return true; }
    if (a === "rgoto") { act("riteGoto", { id: d.id }); return true; }
    if (a === "rdel") { SX.askText("ลบจุดพิธี", "ลบจุดนี้? (เก้าอี้และจุดนั่งยังอยู่)", null, () => act("riteDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "sw") { save({ [d.v]: !el.classList.contains("on") }); return true; }
    return true;
  }
  function input(e) {
    const el = e.target;
    if (el.id === "pp-q") {
      const was = searching();
      q = el.value; page = 0;
      clearTimeout(qTimer);
      // เริ่ม/เลิกค้นหา: วาดทั้งหน้า (แถบชนิดเปลี่ยน) · ระหว่างพิมพ์: วาดแค่การ์ด
      qTimer = setTimeout(() => (was !== searching() ? SX.renderAll() : refreshGrid()), 180);
      return true;
    }
    if (el.id === "pp-lq") { listQ = el.value; clearTimeout(lqTimer); lqTimer = setTimeout(() => SX.get(pageId()), 300); return true; }
    return false;
  }
  /** "7:00" / "0700" / "07.00" → "07:00" · ผิด = เตือน คืนช่องเดิม แล้วส่ง "" */
  function clockOf(v) {
    const t = /^(\d{1,2})[:.]?(\d{2})$/.exec(String(v).trim());
    if (!t || Number(t[1]) > 23 || Number(t[2]) > 59) { SX.toast("ใส่เวลาแบบ 20:00", false); SX.renderAll(); return ""; }
    return `${t[1].padStart(2, "0")}:${t[2]}`;
  }
  function change(e) {
    const ev = /^ev-(min|long|time)$/.exec(e.target.id || "");
    if (ev && ev[1] !== "time") { evNum(ev[1], e.target.value); return true; }
    if (ev) {
      const t = clockOf(e.target.value); if (t) evSet({ when: { time: t } });
      return true;
    }
    const mt = /^ml-(from|to)-(\w+)$/.exec(e.target.id || "");
    if (mt) {
      const t = clockOf(e.target.value); if (!t) return true;
      SX.renderAll();             // เซิร์ฟไม่รับ (เช่นเวลาทับกัน) = ช่องกลับเป็นค่าเดิม
      act("mealSet", { time: { id: mt[2], [mt[1]]: t } }); return true;
    }
    const m = /^ml-(first|every|max)$/.exec(e.target.id || ""); if (!m) return false;
    mealNum(m[1], e.target.value.replace(",", ".")); return true;
  }
  function keydown(e) {
    // Enter ในช่องค้นหา = วางการ์ดใบแรก
    if (e.key === "Enter" && e.target.id === "pp-q") {
      const first = document.querySelector(".pp-card[data-pp='new']");
      if (first && P("propsPlace")) act("newStart", { model: first.dataset.p, name: first.dataset.n, adminKey: X.key });
      e.preventDefault();
      return true;
    }
    return false;
  }

  const XS = {};                // ข้อมูลล่าสุดของแต่ละหน้า (พร็อพ / ห้องโถงใหญ่ ได้ข้อมูลคนละชุด)
  const pageDef = (id) => ({
    render() { X = XS[id] || null; return render(); },
    click, input, change, keydown,
    opts: () => ({ q: listQ, limit, seatProp, seatGroup, mealAll: mealAll && pickFor === "meal", hallAll: mealAll && pickFor === "event" }),
    data(d) {
      const first = !XS[id];
      XS[id] = d;
      if (SX.S.page !== id) return false;
      X = d;
      if (!X) return true;
      if (seatGroup && X.seats && !X.seats.open && !seatProp) seatGroup = "";   // กลุ่มถูกลบไปแล้ว
      const pl = X.seats && X.seats.pull;
      if (pl && pl.tok && pl.tok !== pullTok) { pullTok = pl.tok; if (tab === "seats") pullSheet(pl); }
      if (evNew && X.hall && X.hall.list.some((x) => x.id === evNew)) { evId = evNew; evNew = ""; evMore = false; }   // สร้างเสร็จ = เปิดหน้าแก้เลย
      if (evId && X.hall && !evOpen()) evId = "";
      if (mealAll && pickAll().length) { if ($("ml-grid")) mealSheetDraw(); else if (mealWait) { mealWait = false; mealSheet(); } else mealAll = false; }
      // ⭐ / 🚫 / ล่าสุด เปลี่ยนระหว่างอยู่แท็บวางของ: วาดแค่การ์ด ไม่ล้างช่องค้นหา
      if (!first && tab === "add" && document.getElementById("pp-grid-wrap")) {
        refreshGrid();
        const t = document.querySelector(".pp-top b"); if (t) t.textContent = `วางแล้ว ${X.total.toLocaleString()} / ${Number(X.max).toLocaleString()} ชิ้น`;
        return false;
      }
      return true;
    },
  });
  SX.registerPage(ID, pageDef(ID));
  SX.registerPage(HALL, pageDef(HALL));
  loadIndex().then((ok) => { if (ok) loadCat("curated").then(() => { if (SX.S.page === ID) SX.renderAll(); }); });
})();
