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
  const act = (type, data) => SX.act(ID, type, data);
  const PER_PAGE = 60;

  // ---------------- สถานะของหน้า ----------------
  let X = null;                 // ข้อมูลจากเซิร์ฟ
  let tab = "add";              // add | placed | seats | level | settings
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
  function seatsTab() {
    const S2 = X.seats;
    if (!S2) return `<div class="empty">ต้องมีสิทธิ์ จัดการจุดนั่ง</div>`;
    const rows = S2.list.map((s) => `<div class="rw pp-row">
        <span class="ic">${s.propId ? "🪑" : "📍"}</span>
        <div class="t"><div class="a">${esc(poseTh(s.pose))} <span class="pp-bp blue">${esc(groupTh(s.group))}</span>${s.auto ? ` <span class="pp-bp">อัตโนมัติ</span>` : ""}${s.rite ? ` <span class="pp-bp" style="background:var(--c3c3489, #3c3489);color:var(--tcecbf6, #cecbf6)">🎩 จุดพิธี: ${esc(s.rite)}</span>` : ""}</div>
          <div class="b">${s.propId ? esc(s.prop) : "จุดนั่งลอย"}${s.d != null ? ` · ${s.d < 10 ? s.d.toFixed(1) : Math.round(s.d)} ม.` : s.other ? " · คนละแผนที่" : ""}${s.who ? ` · 🧍 ${esc(s.who)} นั่งอยู่` : ""}</div></div>
        ${S2.mine === s.id ? `<button class="btn sm d" data-pp="sstand">ลุก</button>` : `<button class="btn sm p" data-pp="stry" data-id="${esc(s.id)}" title="นั่งเลย (จากไกลได้ 30 ม.)">🧪 ลองนั่ง</button>`}
        <button class="btn sm" data-pp="spose" data-id="${esc(s.id)}" title="เลือกท่า">🎭</button>
        <button class="btn sm" data-pp="snudge" data-id="${esc(s.id)}" title="ปรับตำแหน่ง">⇆ ปรับ</button>
        <button class="btn sm" data-pp="scopy" data-id="${esc(s.id)}" title="คัดลอก หมวด ท่า ความสูง ไปวางจุดอื่น">📋</button>
        <button class="btn sm" data-pp="sgoto" data-id="${esc(s.id)}" ${s.other ? "disabled" : ""} title="ไปหา">📍</button>
        <button class="btn sm d" data-pp="sdel" data-id="${esc(s.id)}" title="ลบ">🗑</button>
      </div>`).join("");
    const head = seatProp
      ? `<div class="pp-tip">จุดนั่งของ <b>${esc(S2.prop || "?")}</b> · ไปยืนตรงที่จะนั่ง หันหน้าไปทางที่จะนั่งหัน แล้วกด ＋ · กด 🧪 ลองนั่ง แล้ว ⇆ ปรับ ขณะนั่งอยู่ได้เลย</div>
         <div class="pp-chips"><span class="pp-chip on" data-pp="sadd" data-prop="${esc(seatProp)}">＋ จุดนั่งตรงที่ฉันยืน</span>${S2.propAuto ? `<span class="pp-chip" data-pp="sauto" data-prop="${esc(seatProp)}">🪄 จุดนั่งอัตโนมัติ</span>` : ""}<span class="pp-chip" data-pp="sall">‹ ทุกจุดใกล้ตัว</span></div>`
      : `<div class="pp-tip">ผู้เล่นเข้าใกล้จุดนั่งแล้วกด <kbd>E</kbd> นั่ง · <kbd>←</kbd><kbd>→</kbd> เปลี่ยนท่าในกลุ่มเดียวกัน · <kbd>E</kbd> / เดิน = ลุก<br>เพิ่มจุดบนพร็อพ: 📋 วางแล้ว > ปุ่ม 🪑 · จุดลอย (พื้น / กำแพง): ไปยืนตรงนั้นแล้วกด ＋ จุดนั่งลอย</div>
         <div class="pp-chips"><span class="pp-chip on" data-pp="sadd" data-prop="">＋ จุดนั่งลอยตรงที่ฉันยืน</span><span class="pp-chip" data-pp="sautoall">🪄 ใส่จุดนั่งอัตโนมัติให้เก้าอี้ที่วางไว้แล้ว</span></div>`;
    // v1.6.11 📋 ที่คัดลอก (ใช้ร่วมกันทุกแอดมิน บันทึกไว้ในเซิร์ฟ)
    const c = S2.copy;
    const copyBar = c
      ? `<div class="pp-tip">📋 ต้นแบบ: <b>${esc(poseTh(c.pose))}</b> <span class="pp-bp blue">${esc(groupTh(c.group))}</span>${c.lift ? ` · สูง ${c.lift > 0 ? "+" : ""}${Math.round(c.lift)} ซม.` : ""}<br><span style="opacity:.75">จาก ${esc(c.from)}${c.by ? ` · โดย ${esc(c.by)}` : ""}</span></div>
         <div class="pp-chips"><span class="pp-chip on" data-pp="spaste">📌 วางที่คัดลอกตรงที่ฉันยืน (จุดลอย)</span><span class="pp-chip" data-pp="scopyclr">✖ ล้างที่คัดลอก</span></div>`
      : "";
    return `${head}${copyBar}<div class="sec"><span class="grow">${seatProp ? `${S2.list.length} จุด` : `ใกล้ตัว · ทั้งเซิร์ฟ ${S2.total} จุด`}</span><button class="btn sm" data-pp="reload">↻</button></div>
      ${rows || `<div class="empty">${seatProp ? "ยังไม่มีจุดนั่ง" : "ยังไม่มีจุดนั่ง"}</div>`}`;
  }
  let nudgeStep = 5;
  function nudgeSheet(id) {
    const b = (v, l) => `<button class="btn" data-pick="${v}">${l}</button>`;
    SX.openSheet(`<h4>ปรับจุดนั่ง</h4><p>กด 🧪 ลองนั่งก่อน แล้วปรับขณะนั่งอยู่ จะเห็นผลทันที</p>
      <div class="pp-chips">${[1, 5, 10, 25].map((n) => `<span class="pp-chip${nudgeStep === n ? " on" : ""}" data-pick="st:${n}">${n} ซม.</span>`).join("")}</div>
      <div class="pp-pad">
        <span></span>${b("x:1", "⬆ หน้า")}<span></span>
        ${b("y:-1", "⬅ ซ้าย")}${b("try", "🧪")}${b("y:1", "ขวา ➡")}
        <span></span>${b("x:-1", "⬇ หลัง")}<span></span>
      </div>
      <div class="pp-pad">${b("z:1", "⤒ สูงขึ้น")}${b("z:-1", "⤓ ต่ำลง")}${b("here", "📍 ตรงที่ยืน")}
        ${b("r:-15", "⟲ 15°")}${b("r:15", "⟳ 15°")}${b("r:180", "↻ กลับหลัง")}</div>
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v.startsWith("st:")) { nudgeStep = Number(v.slice(3)); nudgeSheet(id); return false; }
      if (v === "try") { act("seatTry", { id }); return false; }
      if (v === "here") { act("seatHere", { id }); return false; }
      const [k, n] = v.split(":"), m = Number(n);
      act("seatNudge", { id, dx: k === "x" ? m * nudgeStep : 0, dy: k === "y" ? m * nudgeStep : 0, dz: k === "z" ? m * nudgeStep : 0, dyaw: k === "r" ? m : 0 });
      return false;
    });
  }
  function poseSheet(id, g) {
    const S2 = X.seats, s = S2.list.find((x) => x.id === id); if (!s) return;
    g = g || s.group;
    SX.openSheet(`<h4>เลือกท่าของจุดนี้</h4><p>ผู้เล่นกด ← → เปลี่ยนได้เฉพาะท่าในกลุ่มเดียวกัน</p>
      <div class="pp-chips">${S2.groups.map(([k, l]) => `<span class="pp-chip${k === g ? " on" : ""}" data-pick="g:${k}">${esc(l)}</span>`).join("")}</div>
      ${S2.poses.filter((p) => p.group === g).map((p) => `<div class="op" data-pick="p:${p.id}"><div>${esc(p.th)}</div>${p.id === s.pose ? '<span class="ck">✓</span>' : ""}</div>`).join("")}
      <div class="ba"><button class="btn" data-cancel>ปิด</button></div>`, (v) => {
      if (v == null) return false;
      if (v.startsWith("g:")) { poseSheet(id, v.slice(2)); return false; }
      act("seatSet", { id, pose: v.slice(2) });
      if (S2.mine === id) act("seatTry", { id, pose: v.slice(2) });
    });
  }

  // ---------------- v1.5.0 🎩 จุดพิธี ----------------
  const hatText = (h) => (!h || h.kind === "none" ? "ไม่มีหมวก" : h.kind === "sorting" ? "🎩 หมวกคัดสรร (เลือกบ้าน)" : h.kind === "gear" ? `ชุดเกม: ${h.gear || "(ยังไม่ใส่ GearID)"}` : (() => { const pr = ((X.rites && X.rites.presets) || []).find(([pp]) => pp === h.path); return pr ? pr[1] : `โมเดล: ${shortName(h.path)}`; })());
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
      ${rows || `<div class="empty">ยังไม่มีจุดพิธี</div>`}
      ${housesHtml(R)}`;
  }
  // 🏠 บ้านของผู้เล่น (จากหมวกคัดสรร)
  let houseQ = "";
  function housesHtml(R) {
    const T = R.houseTh || {}, list = (R.houses || []).filter((h) => !houseQ || String(h.name).toLowerCase().includes(houseQ.toLowerCase()));
    const cnt = Object.entries(R.houseCount || {}).map(([h, n]) => `<span class="pp-bp">${esc((T[h] || [""])[0])} ${esc((T[h] || ["", h])[1])} ${n}</span>`).join(" ");
    const rows = list.slice(0, 100).map((h) => `<div class="rw pp-row"><span class="ic">${esc((T[h.house] || ["🏠"])[0])}</span>
        <div class="t"><div class="a">${esc(h.name)} ${h.on ? `<span class="pp-bp blue">ออนไลน์</span>` : ""}</div><div class="b">${esc((T[h.house] || ["", h.house])[1])} · ${h.at ? new Date(h.at).toLocaleDateString("th-TH") : ""}${h.by ? ` · โดย ${esc(h.by)}` : ""}</div></div>
        <button class="btn sm" data-pp="hmove" data-acc="${esc(h.acc)}" data-n="${esc(h.name)}">ย้ายบ้าน</button>
        <button class="btn sm d" data-pp="hreset" data-acc="${esc(h.acc)}" data-n="${esc(h.name)}">รีเซ็ต</button></div>`).join("");
    return `<div class="sec h" style="margin-top:14px"><span class="grow">🏠 บ้านของผู้เล่น (คัดจากหมวกคัดสรร) · ${(R.houses || []).length} คน</span></div>
      <div class="pp-chips">${cnt}</div>
      <input class="in" id="pp-hq" placeholder="ค้นหาชื่อผู้เล่น" value="${esc(houseQ)}" style="margin:6px 0">
      <div id="pp-hlist">${rows || `<div class="empty">ยังไม่มีใครถูกคัดบ้าน</div>`}</div>`;
  }
  function riteSheet(id) {
    const r = X.rites && X.rites.list.find((x) => x.id === id); if (!r) return;
    const op = (v, a, b) => `<div class="op" data-pick="${v}"><div>${a}${b ? `<small style="display:block;color:var(--t8d8d94, #8d8d94)">${b}</small>` : ""}</div><span class="ch">›</span></div>`;
    SX.openSheet(`<h4>🎩 ตั้งค่าจุดพิธี</h4>
      ${op("name", "ชื่อป้าย", esc(r.name))}
      ${op("seat", "💺 เก้าอี้ที่จะเดินไปนั่ง", r.seat ? `${esc(r.seat.name)} · ท่า ${esc(poseTh(r.seat.pose))}` : "ยังไม่ได้เลือก")}
      ${op("sec", "⏱ เวลานั่ง", `${r.sitSec} วินาที แล้วลุกเอง`)}
      ${op("hat", "🎩 หมวก", esc(hatText(r.hat)))}
      ${r.hat && r.hat.kind === "sorting" ? `${op("lines", "💬 คำพูดหมวก", `${r.customLines ? "แก้เองแล้ว" : "ชุดเริ่มต้น"} · ${r.lines.length} ประโยค + ประกาศบ้าน`)}
        <div class="op" data-pick="sound"><div>🔊 เสียงตอนประกาศบ้าน<small style="display:block;color:var(--t8d8d94, #8d8d94)">เสียงของเกม (อาจเป็นดนตรีสั้น ๆ)</small></div>${SX.sw(r.sound, "")}</div>` : ""}
      ${op("here", "📍 ย้ายจุดกด F มาตรงที่ฉันยืน", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อป้าย", "ขึ้นบนป้ายลอยตรงจุด (ภาษาไทยได้ · ไม่เกิน 30 ตัว)", r.name, (t) => { if (!t) return false; act("riteSet", { id, name: t }); }, { value: r.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "sec") { askNum("เวลานั่ง", r.sitSec, "วินาที", 3, 120, (n) => act("riteSet", { id, sitSec: Math.round(n) })); return false; }
      if (v === "here") { act("riteHere", { id }); return; }
      if (v === "hat") { hatSheet(id); return false; }
      if (v === "lines") { linesSheet(id); return false; }
      if (v === "sound") { act("riteSet", { id, sound: !r.sound }); r.sound = !r.sound; riteSheet(id); return false; }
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
      ${pick("sorting", "🎩 หมวกคัดสรร (Sorting Hat) · โมเดลจริงของเกม · ผู้เล่นเลือกบ้านก่อนนั่ง · หมวกพูด + ประกาศบ้าน", h.kind === "sorting")}
      ${R.presets.map(([pp, l], i) => pick("pre:" + i, esc(l), h.kind === "mesh" && h.path === pp)).join("")}
      ${pick("custom", `🧩 โมเดลอื่น (ใส่ path เอง)${h.kind === "mesh" && !R.presets.some(([pp]) => pp === h.path) ? ` <small style="color:var(--t8d8d94, #8d8d94)">${esc(shortName(h.path))}</small>` : ""}`, h.kind === "mesh" && !R.presets.some(([pp]) => pp === h.path))}
      ${pick("gear", `👒 หมวกของชุดในเกม (GearID)${h.kind === "gear" && h.gear ? ` <small style="color:var(--t8d8d94, #8d8d94)">${esc(h.gear)}</small>` : ""}`, h.kind === "gear")}
      ${pick("gearlist", "📥 ดึงรายชื่อหมวกที่ตัวฉันใส่ได้ (จากเกม)", false)}${gear}
      ${pick("none", "🚫 ไม่มีหมวก (เดินไปนั่งอย่างเดียว)", h.kind === "none")}
      ${h.kind === "mesh" || h.kind === "sorting" ? `<h4 style="margin-top:12px">ตำแหน่งหมวกบนหัว <small style="color:var(--t8d8d94, #8d8d94)">หน้า ${h.ox} · ข้าง ${h.oy} · สูง ${h.oz} ซม.</small></h4>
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
      if (v === "sorting") { setHat({ kind: "sorting" }); return false; }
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

  // 💬 คำพูดหมวกคัดสรร: แก้ทีละประโยค · ประกาศของแต่ละบ้าน · คืนค่าเริ่มต้น
  function linesSheet(id) {
    const r = X.rites && X.rites.list.find((x) => x.id === id); if (!r) return;
    const R = X.rites, T = R.houseTh || {};
    const lines = r.lines.slice(), hl = { ...r.houseLines };
    const saveLines = (a) => { act("riteSet", { id, lines: a }); r.lines = a; r.customLines = true; };
    const saveHL = (o) => { act("riteSet", { id, houseLines: o }); r.houseLines = o; };
    SX.openSheet(`<h4 id="pp-linesheet">💬 คำพูดหมวกคัดสรร</h4><p>หมวกพูดทีละประโยคระหว่างนั่ง แล้วประกาศบ้านก่อนลุก 3 วิ · เวลานั่งสั้นเกินไป หมวกจะข้ามประโยคแรก ๆ (ประโยคละ ≥ 1.5 วิ)</p>
      ${lines.map((t, i) => `<div class="op" data-pick="e:${i}"><div>${i + 1}. ${esc(t)}</div><span class="ch">✎</span></div>`).join("")}
      ${lines.length < 8 ? `<div class="op" data-pick="add"><div>＋ เพิ่มประโยค</div></div>` : ""}
      <h4 style="margin-top:12px">ประโยคประกาศบ้าน</h4>
      ${Object.keys(T).map((h) => `<div class="op" data-pick="h:${h}"><div>${esc(T[h][0])} ${esc(T[h][1])}<small style="display:block;color:var(--t8d8d94, #8d8d94)">${esc(hl[h] || "")}</small></div><span class="ch">✎</span></div>`).join("")}
      <div class="ba"><button class="btn" data-pick="reset">↺ คืนค่าชุดเริ่มต้น</button><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "add") { SX.askText("เพิ่มประโยค", "ไม่เกิน 80 ตัวอักษร", "", (t) => { if (!t) return false; saveLines(lines.concat(t)); setTimeout(() => linesSheet(id), 50); }, { max: 80, ok: "เพิ่ม" }); return false; }
      if (v.startsWith("e:")) {
        const i = Number(v.slice(2));
        SX.askText(`ประโยคที่ ${i + 1}`, "เว้นว่าง = ลบประโยคนี้", "", (t) => { const a = lines.slice(); if (t) a[i] = t; else a.splice(i, 1); if (!a.length) { SX.toast("ต้องมีอย่างน้อย 1 ประโยค", false); return false; } saveLines(a); setTimeout(() => linesSheet(id), 50); }, { value: lines[i], max: 80, ok: "บันทึก" });
        return false;
      }
      if (v.startsWith("h:")) {
        const h = v.slice(2);
        SX.askText(`ประกาศบ้าน ${(T[h] || ["", h])[1]}`, "ขึ้นตัวใหญ่สีประจำบ้าน · ไม่เกิน 60 ตัวอักษร", "", (t) => { if (!t) return false; saveHL({ ...hl, [h]: t }); setTimeout(() => linesSheet(id), 50); }, { value: hl[h] || "", max: 60, ok: "บันทึก" });
        return false;
      }
      if (v === "reset") { act("riteSet", { id, lines: null, houseLines: null }); r.lines = R.defLines.slice(); r.houseLines = { ...R.defHouseLines }; r.customLines = false; linesSheet(id); return false; }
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
      ${r('data-pp="set" data-v="seatRange"', "📡", "ระยะขึ้น \"กด E นั่ง\"", "เข้าใกล้จุดนั่งเท่านี้", `${s.seatRangeCm || 150} ซม.`)}
      ${r('data-pp="set" data-v="seatFade"', "⏳", "แถบท่านั่งจางหายหลัง", "นั่ง / เปลี่ยนท่าแล้วแถบ ← → E ลุก จางหายเมื่อครบเวลา · 0 = โชว์ตลอด", s.seatBarFadeSec === 0 ? "โชว์ตลอด" : `${s.seatBarFadeSec == null ? 5 : s.seatBarFadeSec} วิ`)}
      ${r('data-pp="set" data-v="riteRange"', "🎩", "ระยะกด F ที่จุดพิธี", "เข้าใกล้จุดพิธีเท่านี้ถึงกด F ได้", `${s.riteRangeCm || 200} ซม.`)}
      ${SX.row("", `<span class="ic">📝</span>`, "log จุดพิธี / หมวกคัดสรร", "เขียนทุกขั้นลง console เซิร์ฟ (ไว้หาสาเหตุ) · ทดสอบหมวก: พิมพ์ /hattest", SX.sw(s.riteDebug !== false, 'data-pp="sw" data-v="riteDebug"'), false)}
      <div class="sec h">👁 ระยะมองเห็นป้าย (ทุกระบบ · มีผลทันที)</div>
      ${(() => { const L = { rite: 30, say: 40, npc: null, pet: 30, shop: 25, dun: 40, warp: 30, fade: 50, ...(s.labels || {}) }; const m = (v) => (v == null ? "ค่าเดิม (หน้าสัตว์เลี้ยง)" : `${v} ม.`);
        return [["rite", "🎩", "ป้ายจุดพิธี", "Portkey_Props"], ["say", "💬", "คำพูดหมวกคัดสรร / ประกาศบ้าน", "Portkey_Props"], ["npc", "🏡", "ป้ายบนหัว NPC ฟาร์ม", "sixski-pets v1.3.2+"], ["pet", "🐾", "การ์ดสถานะบนหัวสัตว์", "sixski-pets v1.3.2+"], ["shop", "🏪", "ป้ายร้านค้า NPC กระเป๋า", "Portkey_Bag v1.4.1+"], ["dun", "⚔️", "ป้ายทางเข้า / บอส ดันเจียน", "sixski-dungeon v1.0.0+"], ["warp", "🌀", "ป้ายสถานีวาร์ป", "sixski-warp v1.0.0+"]]
          .map(([k, ic, a2, b2]) => r(`data-pp="set" data-v="lb:${k}"`, ic, a2, b2, m(L[k]))).join("")
          + r('data-pp="set" data-v="lbfade"', "🌫️", "ระยะเริ่มจาง (ทุกป้าย)", "% ของระยะเห็น · 100% = ไม่จาง หายทันทีที่สุดระยะ", `${L.fade}%`)
          + r('data-pp="set" data-v="lball"', "🟰", "ใช้ระยะเดียวกันทุกป้าย", "ใส่ตัวเลขครั้งเดียว ใช้กับทุกป้าย", ""); })()}
      <div class="sec h">ของในเกม</div>
      ${SX.row("", `<span class="ic">🪄</span>`, "เปิดระบบแก้ของในเกม", "ปิด = ของที่ซ่อนไว้กลับมาให้เห็นชั่วคราว", SX.sw(s.levelEdit !== false, 'data-pp="sw" data-v="levelEdit"'), false)}
      ${SX.row("", `<span class="ic">💡</span>`, "ไฟส่องชิ้นที่เลือก", "ในโหมดฉาก (ผู้เล่นใกล้ ๆ เห็นแสงด้วย)", SX.sw(s.selectLight !== false, 'data-pp="sw" data-v="selectLight"'), false)}`;
  }

  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const body = tab === "placed" ? placedTab() : tab === "seats" ? seatsTab() : tab === "rites" ? ritesTab() : tab === "level" ? levelTab() : tab === "settings" ? settingsTab() : addTab();
    return `<div class="pp">${topBar()}${tabs()}${body}</div>`;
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
      const k = v.slice(3), names = { rite: "ป้ายจุดพิธี", say: "คำพูดหมวกคัดสรร", npc: "ป้ายบนหัว NPC ฟาร์ม", pet: "การ์ดบนหัวสัตว์", shop: "ป้ายร้านค้า", dun: "ป้ายดันเจียน", warp: "ป้ายสถานีวาร์ป" };
      return askNum(`ระยะมองเห็น: ${names[k]}`, L[k] == null ? 30 : L[k], "เมตร", 1, 200, (n) => save({ labels: { [k]: n } }));
    }
    if (v === "riteRange") return askNum("ระยะกด F ที่จุดพิธี", s.riteRangeCm || 200, "ซม.", 80, 600, (n) => save({ riteRangeCm: n }));
    if (v === "seatFade") return askNum("แถบท่านั่งจางหายหลัง (0 = โชว์ตลอด)", s.seatBarFadeSec == null ? 5 : s.seatBarFadeSec, "วินาที", 0, 120, (n) => save({ seatBarFadeSec: n }));
    if (v === "seatRange") return askNum("ระยะขึ้น \"กด E นั่ง\"", s.seatRangeCm || 150, "ซม.", 50, 500, (n) => save({ seatRangeCm: n }));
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
    if (a === "more") { limit = Math.min(2000, limit + 150); SX.get(ID); return true; }
    if (a === "reload") { SX.get(ID); return true; }
    if (a === "lshow") { SX.askText("คืนค่า", d.copy ? "คืนของเดิม และลบพร็อพชิ้นที่หยิบมาแทน?" : "คืนของชิ้นนี้ให้กลับมาในฉาก?", null, () => act("levelShow", { key: d.k, removeCopy: !!d.copy }), { ok: "คืนค่า" }); return true; }
    if (a === "lyesf") { act("levelYesF", { key: d.k }); return true; }
    if (a === "lgoto") { act("levelGoto", { key: d.k }); return true; }
    if (a === "lall") { SX.askText("คืนค่าทั้งหมด", "คืนของในเกมทั้งหมด (ลบพร็อพชิ้นที่หยิบมาแทน) และเปิดปุ่ม F คืนทุกจุด?", null, () => act("levelShowAll", { removeCopies: true }), { ok: "คืนค่าทั้งหมด", danger: true }); return true; }
    if (a === "set") { settingPick(d.v); return true; }
    // 💺 จุดนั่ง
    if (a === "seatsof") { seatProp = d.id; tab = "seats"; SX.get(ID); SX.renderAll(); return true; }
    if (a === "sall") { seatProp = ""; SX.get(ID); return true; }
    if (a === "sadd") { act("seatAdd", { propId: d.prop || "" }); return true; }
    if (a === "sauto") { act("seatAuto", { propId: d.prop }); return true; }
    if (a === "sautoall") { SX.askText("จุดนั่งอัตโนมัติ", "ใส่จุดนั่งให้เก้าอี้ / ม้านั่ง (หมวดแนะนำ) ทุกชิ้นที่วางไว้แล้วและยังไม่มีจุดนั่ง?", null, () => act("seatAuto", { all: true }), { ok: "ใส่เลย" }); return true; }
    if (a === "stry") { act("seatTry", { id: d.id }); return true; }
    if (a === "sstand") { act("seatStand", {}); return true; }
    if (a === "spose") { poseSheet(d.id); return true; }
    if (a === "snudge") { nudgeSheet(d.id); return true; }
    if (a === "sgoto") { act("seatGoto", { id: d.id }); return true; }
    if (a === "scopy") { act("seatCopy", { id: d.id }); return true; }
    if (a === "spaste") { act("seatPaste", {}); return true; }
    if (a === "scopyclr") { act("seatCopyClear", {}); return true; }
    if (a === "sdel") { SX.askText("ลบจุดนั่ง", "ลบจุดนั่งนี้?", null, () => act("seatDel", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    // 🎩 จุดพิธี
    if (a === "radd") { act("riteAdd", {}); return true; }
    if (a === "rtry") { act("riteTry", { id: d.id }); return true; }
    if (a === "redit") { riteSheet(d.id); return true; }
    if (a === "rgoto") { act("riteGoto", { id: d.id }); return true; }
    if (a === "hreset") { SX.askText("รีเซ็ตบ้าน", `ให้ ${d.n} กลับไปไม่มีบ้าน (คัดใหม่ได้ที่จุดพิธี)?`, null, () => act("houseReset", { acc: d.acc }), { ok: "รีเซ็ต", danger: true }); return true; }
    if (a === "hmove") { const T = (X.rites && X.rites.houseTh) || {}; SX.pickList(`ย้ายบ้านของ ${d.n}`, Object.keys(T).map((h) => [h, `${T[h][0]} ${T[h][1]}`]), "", (h) => act("houseSet", { acc: d.acc, house: h })); return true; }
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
    if (el.id === "pp-hq") { houseQ = el.value; const box = document.getElementById("pp-hlist"); if (box && X.rites) { const tmp = document.createElement("div"); tmp.innerHTML = housesHtml(X.rites); const nl = tmp.querySelector("#pp-hlist"); if (nl) box.innerHTML = nl.innerHTML; } return true; }
    if (el.id === "pp-lq") { listQ = el.value; clearTimeout(lqTimer); lqTimer = setTimeout(() => SX.get(ID), 300); return true; }
    return false;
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

  SX.registerPage(ID, {
    render,
    click, input, keydown,
    opts: () => ({ q: listQ, limit, seatProp }),
    data(d) {
      const first = !X;
      X = d;
      if (!X) return true;
      // ⭐ / 🚫 / ล่าสุด เปลี่ยนระหว่างอยู่แท็บวางของ: วาดแค่การ์ด ไม่ล้างช่องค้นหา
      if (!first && tab === "add" && document.getElementById("pp-grid-wrap")) {
        refreshGrid();
        const t = document.querySelector(".pp-top b"); if (t) t.textContent = `วางแล้ว ${X.total.toLocaleString()} / ${Number(X.max).toLocaleString()} ชิ้น`;
        return false;
      }
      return true;
    },
  });
  loadIndex().then((ok) => { if (ok) loadCat("curated").then(() => { if (SX.S.page === ID) SX.renderAll(); }); });
})();
