// =====================================================================
// เมนูท่าทาง (F3) ของ Portkey_Emote  v1.2.0
// คลิกชื่อท่า = เล่นทันที · ⭐ = เก็บเป็นท่าโปรด · X = หยุดท่า · Esc / F3 = ปิด
// =====================================================================
let D = null;                          // { cats, list, favs }
let keys = { menu: "f3", stop: "x", place: "g" };
let state = { playing: "", anchored: false };
let tab = "emote";
try { tab = localStorage.getItem("pkemote.tab") || "emote"; } catch { /* ไม่เป็นไร */ }
let q = "";
const $ = (id) => document.getElementById(id);
const esc = PK.esc;

function itemsOf(t) {
  if (!D) return [];
  if (t === "fav") {
    return D.favs.map((id) => D.list.find((x) => x.id === id)).filter(Boolean);
  }
  return D.list.filter((x) => x.cat === t);
}
const catLabel = (id) => { const c = D && D.cats.find((x) => x.id === id); return c ? c.label : ""; };

function renderTabs() {
  $("tabs").innerHTML = D.cats.map((c) => `<button data-tab="${esc(c.id)}" class="${c.id === tab ? "on" : ""}"><b>${esc(c.icon)}</b>${esc(c.label)}</button>`).join("");
}
function renderList() {
  const all = itemsOf(tab);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = words.length ? all.filter((x) => words.every((w) => x.name.toLowerCase().includes(w))) : all;
  $("count").textContent = words.length ? `${catLabel(tab)} · เจอ ${rows.length} จาก ${all.length} ท่า` : `${catLabel(tab)} · ${all.length} ท่า`;
  if (!rows.length) {
    $("list").innerHTML = `<div class="empty">${tab === "fav" && !all.length ? "ยังไม่มีท่าโปรด<br>กด ☆ หลังชื่อท่าเพื่อเก็บไว้ที่นี่" : "ไม่พบท่าที่ค้นหา"}</div>`;
    return;
  }
  const favs = new Set(D.favs);
  $("list").innerHTML = rows.map((x, i) => {
    const on = state.playing === x.id;
    const badge = on ? `<span class="playing">● กำลังเล่น</span>` : "";
    const tag = tab === "fav" ? `<span class="tagc">${esc(catLabel(x.cat))}</span>` : "";
    return `<div class="row ${on ? "on" : ""}" data-id="${esc(x.id)}">
      <span class="n">${i + 1}.</span><span class="x">${esc(x.name)}</span>${badge}${tag}
      <button class="st ${favs.has(x.id) ? "f" : ""}" data-fav="${esc(x.id)}" title="ท่าโปรด">${favs.has(x.id) ? "★" : "☆"}</button></div>`;
  }).join("");
}
function renderFoot() {
  const L = PK.keyLabel;
  $("foot").innerHTML = `<span><span class="k">คลิก</span>เล่นท่า</span>
    <span><span class="k red">${esc(L(keys.stop))}</span>หยุดท่า</span>
    <span><span class="k">Esc</span>/ <span class="k">${esc(L(keys.menu))}</span>ปิดเมนู</span>
    <span class="sub">ปิดเมนูแล้วกด <b>${esc(L(keys.place))}</b> เพื่อขยับตัวให้ตรงจุด (เช่น นั่งบนม้านั่ง)</span>`;
}
function render() {
  if (!D) return;
  if (!D.cats.some((c) => c.id === tab)) tab = "emote";
  renderTabs();
  renderList();
  renderFoot();
}

document.addEventListener("click", (e) => {
  const fav = e.target.closest("[data-fav]");
  if (fav) { e.stopPropagation(); PK.send("pk:fav", { id: fav.dataset.fav }); return; }
  const t = e.target.closest("[data-tab]");
  if (t) {
    tab = t.dataset.tab;
    try { localStorage.setItem("pkemote.tab", tab); } catch { /* ไม่เป็นไร */ }
    $("list").scrollTop = 0;
    render();
    return;
  }
  if (e.target.id === "q-clear") { q = ""; $("q").value = ""; renderList(); return; }
  const row = e.target.closest(".row[data-id]");
  if (row) PK.send("pk:play", { id: row.dataset.id });
});
$("q").addEventListener("input", (e) => { q = e.target.value; renderList(); });

window.addEventListener("keydown", (e) => {
  const typing = e.target && /INPUT|TEXTAREA/.test(e.target.tagName);
  if (typing) {
    if (e.key === "Escape") { e.preventDefault(); if (q) { q = ""; e.target.value = ""; renderList(); } e.target.blur(); }
    return;
  }
  if (e.key === "Escape" || (e.code && e.code === PK.keyToCode(keys.menu))) { e.preventDefault(); PK.send("pk:close", null); return; }
  if (e.code && e.code === PK.keyToCode(keys.stop)) { e.preventDefault(); PK.send("pk:stop", null); }
});

PK.on("pk:boot", (d) => { if (d && d.keys) { keys = { ...keys, ...d.keys }; renderFoot(); } });
PK.on("pk:data", (d) => { if (!d) return; D = d; render(); });
PK.on("pk:state", (d) => {
  if (!d) return;
  state = { playing: d.playing || "", anchored: !!d.anchored };
  if (D) renderList();
});
PK.ready();
