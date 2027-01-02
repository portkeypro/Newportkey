// =====================================================================
// SIXSKI_Admin v1.35.0: หน้า แดชบอร์ด · หน้า ผู้เล่น (กดชื่อ = กางคำสั่ง) · หน้าต่าง ดูกระเป๋า / ให้ไอเท็ม
// โหลดก่อน people.js (ใช้ S, RENDER, openSheet ... ของ app.js) · หน้าจอแค่แสดงผล สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
const PX = { tab: "on", house: "*", q: "", open: "", more: "", info: {}, sign: 1, cur: "s", self: false, pins: null };
const HOUSES = [["Gryffindor", "กริฟฟินดอร์", "#8a2a20"], ["Slytherin", "สลิธีริน", "#2f5d43"], ["Ravenclaw", "เรเวนคลอ", "#2c4a72"], ["Hufflepuff", "ฮัฟเฟิลพัฟ", "#a07b22"]];
const houseTh = (id) => (HOUSES.find((h) => h[0] === id) || [])[1] || "";
const crest = (id) => `<img src="/Portkey_Bag/ui/skin/crest-${id ? id.toLowerCase() : "none"}.png" alt="">`;
const pxNum = (n) => Number(n || 0).toLocaleString("en-US");
const dmy = (t) => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const pxFull = () => can("dash");
const pxSelf = (p) => String(p.id) === String(S.me.id);
const pxLower = (p) => (S.head ? p.lv > 0 : S.lv < (p.lv ?? 99));
const pxPeer = (p) => (S.head ? p.lv >= 0 : S.lv <= (p.lv ?? 99)); // ยศเท่ากันหรือต่ำกว่า
/** ปุ่มของคำสั่งนี้ใช้กับคนนี้ได้ไหม (ไม่ได้ = ไม่แสดง) */
function pxMay(k, p) {
  const self = pxSelf(p), full = pxFull();
  if (["goto", "bring"].includes(k)) return can(k) && !self && (k === "goto" || pxPeer(p));
  if (["heal", "revive"].includes(k)) return can(k);
  if (["warn", "kick"].includes(k)) return can(k) && !self && pxLower(p);
  if (!full) return false;
  if (k === "send") return can("warp");
  if (k === "money") return can("bagMoney") && (self || pxPeer(p));
  if (k === "bag") return can("bagView") && (self || pxPeer(p));
  if (k === "give") return can("bagItems") && (self || pxPeer(p));
  if (k === "hist") return canAny("ban", "warn", "kick") && !self;
  if (k === "ban") return can("ban") && !self && pxLower(p);
  if (k === "mute") return can("mute") && !self && pxLower(p);
  return can(k);
}
const pxBtn = (k, label, cls, dis) => `<button class="${cls || ""}" data-px="${k}" ${dis ? "disabled" : ""}>${label}</button>`;
const pxRow = (name, btns) => { const l = btns.filter(Boolean); return l.length ? `<div class="adm-pl-r"><small>${name}</small>${l.join("")}</div>` : ""; };
// v1.35.0 ปุ่มของระบบอื่น: [แถว, หน้าเสริม, ปุ่ม, สิทธิ์ (ข้อใดข้อหนึ่ง), ทำกับคนที่ไม่ออนไลน์ได้ไหม] · เนื้อในหน้าต่างอยู่ที่ registerPage(id, { who }) ของระบบนั้น
const WHO = [["ตัวละคร", "dorm", "🏰 บ้าน", ["whoDorm"], true], ["ตัวละคร", "dungeon", "⭐ เลเวล", ["whoLevel"], true], ["ตัวละคร", "skills", "✨ สกิล", ["whoSkill", "whoScroll"], false], ["ตัวละคร", "pkcreator", "🪞 แต่งตัวใหม่", ["whoDress"], false],
  ["การเรียน", "studenid", "🎓 ข้อมูลนักเรียน", ["whoCard"], true], ["การเรียน", "school", "📚 วิชาเรียน", ["whoSchool"], true], ["การเรียน", "wand", "🪄 ไม้กายสิทธิ์", ["whoWand"], true],
  ["อื่นๆ", "warp", "🔥 ผงฟลู", ["whoFloo"], true], ["อื่นๆ", "pets", "🐶 สัตว์เลี้ยง", ["whoPets"], false]];
const whoBtns = (name, p) => (pxFull() ? WHO.filter(([n, ext, , perms, off]) => n === name && S.exts[ext] && canAny(...perms) && (p.id || off)).map(([, ext, label]) => pxBtn(`who:${ext}`, label)) : []);
/** แถบคำสั่งที่กางใต้ชื่อ (ใช้ทั้งหน้าผู้เล่นและแดชบอร์ด) */
function pxPanel(p, i, extra) {
  const m = (k, l, c, d) => (pxMay(k, p) ? pxBtn(k, l, c, d) : ""), g = S.give || {}, n = (v) => (v == null ? "-" : `${v}%`);
  const stat = i ? [i.down ? `<b class="adm-pl-dn">💫 สลบอยู่</b>` : `❤️ เลือด ${n(i.hp)}`, `🍗 อาหาร ${n(i.food)}`, `💧 น้ำ ${n(i.water)}`, i.money != null ? `💰 ${pxNum(i.money)}` : "", i.money != null ? `🪙 ${pxNum(i.galleon)}` : "", i.warns ? `⚠️ เตือน ${i.warns} ครั้ง` : "", i.muted ? "🔇 ใบ้ไมค์อยู่" : ""].filter(Boolean) : ["กำลังโหลด…"];
  const rows = pxRow("ตัวละคร", whoBtns("ตัวละคร", p)) + pxRow("การเรียน", whoBtns("การเรียน", p));
  if (!p.id) return `<div class="adm-pl-in" data-px-who="">${rows}${pxRow("อื่นๆ", whoBtns("อื่นๆ", p))}<div class="mu adm-pl-of">ผู้เล่นไม่ได้ออนไลน์ ทำได้เฉพาะคำสั่งด้านบน</div></div>`;
  const down = !!(i && i.down), muted = !!(i && i.muted);
  const money = pxMay("money", p) ? `<div class="adm-pl-r adm-pl-rm"><small>เงิน</small><span class="adm-pl-seg">${pxBtn("sign:1", "+", `plus${PX.sign > 0 ? " on" : ""}`)}${pxBtn("sign:-1", "−", `minus${PX.sign < 0 ? " on" : ""}`)}</span><input id="adm-pl-amt" class="in" inputmode="numeric" placeholder="จำนวน" autocomplete="off"><span class="adm-pl-seg">${pxBtn("cur:s", esc(g.currency || "ซิกเกิ้ล"), PX.cur === "s" ? "on" : "")}${pxBtn("cur:g", esc(g.galleonName || "เกลเลียน"), PX.cur === "g" ? "on" : "")}</span>${pxBtn("money", "ตกลง", "ok")}</div>` : "";
  return `<div class="adm-pl-in" data-px-who="${esc(p.id)}"><div class="adm-pl-st">${stat.map((x) => `<span>${x}</span>`).join("")}</div>${money}
    ${pxRow("ไอเท็ม", [m("bag", "🎒 ดูกระเป๋า"), m("give", "🎁 ให้ไอเท็ม")])}
    ${pxRow("ช่วยเหลือ", [m("revive", "⟲ ช่วยชีวิต", down ? "hot" : ""), m("heal", "❤️ เติมเลือด", "", down), m("needs", "🍗 ฟื้นฟู")])}
    ${rows}${pxRow("อื่นๆ", whoBtns("อื่นๆ", p).concat(extra || []))}${pxRow("ลงโทษ", [m("warn", "⚠️ เตือน"), m("hist", "📋 ประวัติ"), m("mute", muted ? "🔊 เลิกใบ้ไมค์" : "🔇 ใบ้ไมค์", muted ? "hot" : ""), m("kick", "👢 เตะ"), m("ban", "🚫 แบน", "dg")])}</div>`;
}

// ---------------------------------------------------------------------
// 👥 หน้า ผู้เล่น
// ---------------------------------------------------------------------
const pxKey = (p) => (p.id ? `i${p.id}` : `a${p.acc}`);
const pxAll = () => (PX.tab === "all" && pxFull() ? (S.plAll || []).map((x) => { const on = x.id && S.players.find((p) => String(p.id) === String(x.id)); return on ? { ...x, ...on } : x.id ? { ...x, id: "" } : x; }) : S.players);
function pxList() {
  const q = PX.q.trim().toLowerCase(), all = PX.tab === "all" && pxFull();
  if (all && !S.plAll) return `<div class="empty">กำลังโหลดรายชื่อ…</div>`;
  const inHouse = pxAll().filter((p) => PX.house === "*" || (p.house || "") === PX.house);
  const hit = inHouse.filter((p) => !q || `${p.nickname} ${p.sub || ""} ${p.rank || ""}`.toLowerCase().includes(q) || String(p.id) === q);
  const on = inHouse.filter((p) => p.id).length, name = PX.house === "*" ? "" : `${houseTh(PX.house) || "ยังไม่มีบ้าน"} `;
  const line = (p) => {
    const key = pxKey(p), open = PX.open === key, i = PX.info[key], more = open && PX.more === key;
    const sub = [esc(p.sub || ""), open ? esc(houseTh((i && i.house) || p.house) || "ยังไม่มีบ้าน") : "", open && i && i.level ? `เลเวล ${i.level}` : "", open && i && i.created ? `สร้าง ${dmy(i.created)}` : "", !p.id && p.seen ? `เข้าล่าสุด ${since(p.seen)}` : "", p.banned ? "ถูกแบนอยู่" : ""].filter(Boolean).join(" · ");
    const acts = !open ? (p.down ? '<span class="adm-pl-dn">💫 สลบอยู่</span>' : '<span class="adm-pl-ch">›</span>') : `<span class="adm-pl-top">${p.id
      ? `${pxMay("goto", p) ? pxBtn("goto", "🏃 ไปหา") : ""}${pxMay("bring", p) ? pxBtn("bring", "🧲 ดึงมา") : ""}${pxMay("send", p) ? pxBtn("send", "📍 ส่งไปสถานที่") : ""}${pxBtn("more", "⋯", more ? "on" : "")}`
      : `${canAny("ban", "warn", "kick") ? pxBtn("hist", "📋 ประวัติ") : ""}${can("ban") && !p.banned && pxLower(p) ? pxBtn("banoff", "🚫 แบน", "dg") : ""}${WHO.some(([n]) => whoBtns(n, p).length) ? pxBtn("more", "⋯", more ? "on" : "") : ""}`}</span>`;
    return `<div class="pl adm-pl${open ? " sel" : ""}${more ? " more" : ""}" data-px-row="${esc(key)}">${av(p.nickname, p.color)}<span class="adm-pl-nm"><i class="adm-pl-dot${p.id ? " on" : ""}"></i>${p.id ? `[${esc(p.id)}] ` : ""}${esc(p.nickname)}${rankTag(p.rank, p.color)}${p.id && pxSelf(p) ? ' <span class="mu">(คุณ)</span>' : ""}<small class="nm-sub">${sub}</small></span>${acts}</div>${more ? pxPanel(p, i) : ""}`;
  };
  return `<div class="sec">${name}${all ? `${inHouse.length} คน · ออนไลน์ ${on} คน` : `ออนไลน์ ${on} คน · กดชื่อเพื่อเปิดคำสั่ง`}</div>${hit.slice(0, 100).map(line).join("") || `<div class="empty">${q ? "ไม่พบผู้เล่น" : all ? "ยังไม่มีใคร" : "ไม่มีผู้เล่นออนไลน์"}</div>`}${hit.length > 100 ? `<div class="sec">แสดง 100 จาก ${hit.length} คน · พิมพ์ค้นหาเพื่อดูคนอื่น</div>` : ""}`;
}
RENDER.players = () => {
  const full = pxFull(); if (!full) { PX.tab = "on"; PX.house = "*"; }
  const chip = (v, l, c) => `<button class="${PX.house === v ? "on" : ""}" ${c ? `style="--h:${c}"` : ""} data-px="house:${v}">${v && v !== "*" ? crest(v) : ""}${l}</button>`;
  return `<div class="pl-q"><input id="adm-pl-q" class="in" data-keep="no" placeholder="🔍 ค้นหาชื่อ Discord หรือเลข ID" value="${esc(PX.q)}" autocomplete="off"></div>
    ${full ? `<div class="tabs"><button class="${PX.tab === "on" ? "on" : ""}" data-px="tab:on">ออนไลน์ (${S.players.length})</button><button class="${PX.tab === "all" ? "on" : ""}" data-px="tab:all">ทั้งหมด${S.plAll ? ` (${S.plAll.length})` : ""}</button></div>
    <div class="adm-pl-fl">${chip("*", "ทุกบ้าน")}${HOUSES.map(([id, l, c]) => chip(id, l, c)).join("")}${chip("", "ยังไม่มีบ้าน")}</div>` : ""}<div id="adm-pl-list">${pxList()}</div>`;
};

// ---------------------------------------------------------------------
// 🏠 แดชบอร์ด (Head_Admin + ยศ Admin)
// ---------------------------------------------------------------------
RENDER.dash = () => {
  const d = S.dash, st = S.state || {}, r = S.head ? { name: "Head_Admin", color: "#b8860b" } : S.rank, me = { id: S.me.id, lv: S.lv };
  const tog = [["godmode", "🛡 อมตะ", st.god], ["invisible", "👻 ล่องหน", st.invisible], ["fly", "🧹 บิน", st.fly]].filter(([k]) => can(k)).map(([k, l, on]) => pxBtn(k, l, on ? "hot" : ""));
  const f = S.exts.pkcreator && (S.extData.pkcreator || {}).form;
  const extra = [can("warp") ? pxBtn("send", "📍 ไปสถานที่") : "", pxBtn("mytags", "🏷 ป้ายบนหัว", S.tags.mine !== false ? "hot" : ""),
    f ? pxBtn(f.on ? "formOff" : "formOn", f.busy ? "กำลังเปลี่ยน…" : f.on ? "↩ กลับร่างเดิม" : `⚧ สลับเป็น${esc(f.to)}`, f.on ? "hot" : "", f.busy || (!f.on && !f.ok)) : "", f && f.has ? pxBtn("formEdit", "✏️ แต่งร่างแปลง", "", f.busy) : ""];
  const go1 = (page, ic, a, b) => (visiblePage(page) ? `<button data-nav-go="${page}"><i>${ic}</i><span><small>${a}</small><b>${b}</b></span><em>›</em></button>` : "");
  const c = S.clock || {}, cards = go1("settings", "🕐", "เวลาในเกม", `<span data-live-clock>${clockText()}</span>`) + go1("settings", "🌦", "สภาพอากาศ", `${esc(c.weatherLabel || "-")}${d && d.wxAuto ? " · สุ่ม" : ""}`) + go1("announce", "📢", "ประกาศ", "เขียนประกาศ");
  const box = (n, l, small) => `<div><b>${n}${small || ""}</b><span>${l}</span></div>`, todo = (d && d.todo) || [];
  return `<div class="adm-dash-hi${PX.self ? " op" : ""}"><div><span>สวัสดี</span><b>${esc(S.me.name)}</b><div>${rankTag(r && r.name, r && r.color)}</div></div><span class="adm-pl-top" data-px-who="${esc(S.me.id)}">${tog.join("")}${pxBtn("self", "⋯", PX.self ? "on" : "")}</span></div>
    ${PX.self ? pxPanel(me, PX.info[`i${S.me.id}`], extra) : ""}
    ${!d ? `<div class="empty">กำลังโหลด…</div>` : `<div class="adm-dash-n">${box(d.online, "🟢 ออนไลน์ตอนนี้", d.max ? `<i> / ${d.max}</i>` : "")}${box(pxNum(d.total), "👥 ผู้เล่นทั้งหมด")}${box(pxNum(d.noHouse), "🎩 ยังไม่มีบ้าน")}${box(pxNum(d.banned), "🚫 ถูกแบนอยู่")}</div>
    <div class="sec h">แต่ละบ้าน <span class="mu">· กดเพื่อดูรายชื่อ</span></div>
    <div class="adm-dash-h">${HOUSES.map(([id, l, col]) => { const h = d.houses.find((x) => x.id === id) || {}; return `<button style="--h:${col}" data-px="dashhouse:${id}">${crest(id)}<span><b>${l}</b><span><strong>${h.online || 0}</strong> ออนไลน์</span><small>สมาชิก ${pxNum(h.members)} คน</small></span></button>`; }).join("")}</div>`}
    ${cards ? `<div class="adm-dash-go">${cards}</div>` : ""}
    ${todo.length ? `<div class="sec h">ต้องจัดการ</div>${todo.map((t) => row(`data-nav-go="${esc(t.page)}"`, "", `<span class="tt ${t.color}">${esc(t.tag)}</span>${esc(t.title)}`, esc(t.sub), `${t.count ? `<b>${esc(t.count)}</b>` : ""}<span class="ch">›</span>`)).join("")}` : ""}`;
};
RENDER.none = () => `<div class="empty">ยศของคุณยังไม่มีหน้าที่ใช้ได้<br><span class="mu">ให้ Head_Admin เปิดสิทธิ์ที่หน้า จัดการยศ</span></div>`;

// ---------------------------------------------------------------------
// โหลดข้อมูล / คำสั่ง
// ---------------------------------------------------------------------
function pxAskInfo() {
  if (S.page === "dash") { if (PX.self) emit("plInfo", {}); return; }
  const k = PX.open; if (S.page !== "players" || !k) return;
  if (k[0] === "i") emit("plInfo", { targetId: k.slice(1) }); else if (pxFull()) emit("plInfo", { acc: k.slice(1) });
}
function pxLoad(key) {
  if (key === "dash") { emit("dash"); if (S.exts.pkcreator) emit("xGet", { ext: "pkcreator", opts: {} }); }
  if (key === "players" && pxFull()) emit("plAll");
  if (pxFull() && canAny("bagMoney", "bagItems") && !S.give) emit("giveList");
  pxAskInfo();
}
let pxTimer = null;
/** หลังสั่งอะไรเสร็จ: อ่านสถานะใหม่ (รวมหลายคำสั่งติดกันเป็นรอบเดียว) */
function pxSoon(ms) { if (!["dash", "players"].includes(S.page)) return; clearTimeout(pxTimer); pxTimer = setTimeout(() => { emit("refreshPlayers"); if (S.page === "dash") emit("dash"); pxAskInfo(); }, ms || 700); }
Object.assign(DATA_IN, {
  dash(d) { S.dash = d; if (S.page === "dash") renderAll(); },
  plAll(l) { S.plAll = Array.isArray(l) ? l : []; if (S.page === "players") renderAll(); },
  plInfo(d) { if (!d) return; PX.info[d.off ? `a${d.acc}` : `i${d.id}`] = d; if (["dash", "players"].includes(S.page)) renderAll(); },
  plPins(l) { const t = PX.pins; PX.pins = null; if (t) pinSheet(t, l || []); },
  plBag(d) { if (d) (d.mode === "give" ? giveData : boxData)(d); },
});
function pinSheet(t, list) {
  if (!list.length) return toast("ยังไม่มีสถานที่ ไปปักได้ที่หน้า สถานที่", false);
  const ops = (q) => list.filter((x) => !q || `${x.name} ${x.cat}`.toLowerCase().includes(q)).map((x) => `<div class="op" data-pick="${esc(x.id)}"><div>${esc(x.name)}${x.cat ? `<small>${esc(x.cat)}</small>` : ""}</div></div>`).join("") || `<div class="empty">ไม่พบสถานที่</div>`;
  openSheet(`<h4>${t.self ? "ไปสถานที่" : `ส่ง ${esc(t.name)} ไปสถานที่`}</h4><input id="adm-pl-pq" class="in" data-keep="no" placeholder="🔍 ค้นหาสถานที่" autocomplete="off"><div id="adm-pl-pins">${ops("")}</div>`, (v) => { if (v == null) return false; emit("sendTo", { place: v, ...(t.self ? {} : { targetId: t.id }) }); });
  $("adm-pl-pq").addEventListener("input", (e) => { $("adm-pl-pins").innerHTML = ops(e.target.value.trim().toLowerCase()); });
}
function pxAct(k, v, p) {
  const self = pxSelf(p), T = { targetId: p.id }, label = `[${p.id}] ${p.nickname || S.me.name}`;
  if (["godmode", "invisible", "fly"].includes(k)) return emit(k);
  if (k === "mytags") return emit("myTags", { on: S.tags.mine === false });
  if (k === "who") return openWho(v, p, p.id ? label : p.nickname);
  if (/^form/.test(k)) return SX.act("pkcreator", k, {});
  if (k === "sign") { PX.sign = Number(v); return renderAll(); }
  if (k === "cur") { PX.cur = v; return renderAll(); }
  if (k === "money") {
    const el = $("adm-pl-amt"), n = Math.trunc(Number(String(el.value).replace(/[, ]/g, "")));
    if (!(n >= 1 && n <= 1e9)) { el.classList.add("bad"); return el.focus(); }
    el.classList.remove("bad"); el.value = ""; emit("giveMoney", { ...T, cur: PX.cur, amount: n * PX.sign }); return pxSoon();
  }
  if (k === "send") { PX.pins = { self, id: p.id, name: label }; return emit("plPins"); }
  if (k === "bag") return openBox(p.id, label);
  if (k === "give") return openGive(p.id, label);
  if (k === "hist") return emit("hist", p.id ? T : { acc: p.acc });
  if (k === "banoff") return banSheet({ name: p.nickname, sub: p.sub, acc: p.acc, warns: p.warns });
  if (k === "warn") return warnSheet(p);
  if (k === "kick") return askText("เตะผู้เล่น", `เตะ ${oneLine(p)} ออกจากเซิร์ฟ`, "เหตุผล (ไม่ใส่ก็ได้)", (reason) => emit("kick", { ...T, reason }), { ok: "เตะ", danger: true });
  if (k === "ban") return banSheet({ name: label, sub: p.sub, id: p.id, warns: p.warns });
  if (k === "mute") return emit("mute", { ...T, on: !(PX.info[`i${p.id}`] || {}).muted });
  if (["heal", "revive", "needs", "goto", "bring"].includes(k)) { emit(k, self ? {} : T); pxSoon(k === "revive" ? 1500 : 700); }
}
$("content").addEventListener("click", (e) => {
  const b = e.target.closest("[data-px]"), rw = e.target.closest("[data-px-row]");
  if (b) {
    if (b.disabled) return;
    const [k, v] = [b.dataset.px.split(":")[0], b.dataset.px.slice(b.dataset.px.indexOf(":") + 1)];
    if (k === "tab") { PX.tab = v; PX.open = PX.more = ""; if (v === "all") emit("plAll"); return renderAll(); }
    if (k === "house") { PX.house = v === "house" ? "" : v; PX.open = PX.more = ""; return renderAll(); }
    if (k === "dashhouse") { Object.assign(PX, { house: v, tab: "all", q: "", open: "", more: "" }); return go("players"); }
    if (k === "self") { PX.self = !PX.self; renderAll(); return pxAskInfo(); }
    if (k === "more") { PX.more = PX.more === PX.open ? "" : PX.open; renderAll(); return pxAskInfo(); }
    if (S.page === "dash") return pxAct(k, v, S.players.find(pxSelf) || { id: S.me.id, nickname: S.me.name, lv: S.lv });
    const p = pxAll().find((x) => pxKey(x) === PX.open); if (p) pxAct(k, v, p);
    return;
  }
  if (rw) { const k = rw.dataset.pxRow; PX.open = PX.open === k ? "" : k; if (PX.more && PX.open) PX.more = k; else PX.more = ""; renderAll(); pxAskInfo(); }
});
$("content").addEventListener("input", (e) => { if (e.target.id === "adm-pl-q") { PX.q = e.target.value; $("adm-pl-list").innerHTML = pxList(); } });
$("content").addEventListener("keydown", (e) => { if (e.target.id === "adm-pl-amt" && e.key === "Enter") { const ok = $("content").querySelector('[data-px="money"]'); if (ok) ok.click(); } });

// ---------------------------------------------------------------------
// 🧩 หน้าต่างรายคนของระบบอื่น (บ้าน เลเวล สกิล บัตร วิชา ไม้ ผงฟลู สัตว์เลี้ยง)
//   registerPage(id, { who: { title, wide, render(w, data), act(คำสั่ง, [ค่า], w, data, val) } }) · เซิร์ฟส่ง data.who กลับมาตาม opts.who { sid, acc, key }
//   ปุ่ม data-wh="คำสั่ง|ค่า|ค่า" · data-ask = ต้องกดซ้ำเพื่อยืนยัน · val(id) = ค่าในช่องกรอก · act คืน true = วาดใหม่
// ---------------------------------------------------------------------
const WH = { id: "", name: "", ask: null };
const whoUp = () => !$("sheet").classList.contains("hidden") && !!$("sheet-box").querySelector("[data-wh-win]");
function openWho(id, p, name) {
  if (id === "pkcreator") return askText("ให้แต่งตัวใหม่", `เปิดหน้าสร้างตัวละครให้ ${name} ? ผู้เล่นแต่งตรงที่ยืนอยู่ ไม่ถูกวาร์ป`, null, () => SX.act(id, "openFor", { id: String(p.id) }), { ok: "เปิดให้" });
  Object.assign(WH, { id, name, ask: null });
  S.extData[id] = null;
  openSheet(`<div data-wh-win="${id}"><div class="empty">กำลังโหลด…</div></div>`, () => false);
  $("sheet-box").classList.add("adm-wh");
  emit("xGet", { ext: id, opts: { who: p.id ? { sid: String(p.id) } : { acc: p.acc } } });
}
/** ข้อมูลของหน้าเสริมมาใหม่ (app.js เรียก) */
function whoData(id) { if (id === WH.id && whoUp()) drawWho(); }
function drawWho() {
  const box = $("sheet-box"), def = (EXT[WH.id] || {}).who, d = S.extData[WH.id], w = d && d.who, typed = {};
  for (const e of box.querySelectorAll("input[id],select[id]")) if (e.dataset.typed) typed[e.id] = e.value;
  const act = document.activeElement, foc = act && box.contains(act) && act.id ? [act.id, act.selectionStart] : null, old = box.querySelector(".adm-wh-b"), top = old ? old.scrollTop : 0;
  let body;
  if (!d) body = `<div class="empty">เปิดไม่ได้ ระบบนี้ปิดอยู่ หรือคุณไม่มีสิทธิ์</div>`;
  else if (!def) body = `<div class="empty">ระบบนี้ยังเป็นรุ่นเก่า อัปเดตแล้ว restart ก่อน</div>`;
  else if (!w || w.gone) body = `<div class="empty">ผู้เล่นออกไปแล้ว</div>`;
  else try { body = def.render(w, d); } catch (e) { console.error(e); body = `<div class="empty">แสดงหน้านี้ไม่ได้</div>`; }
  box.classList.toggle("wide", !!(def && def.wide));
  box.innerHTML = `<div data-wh-win="${WH.id}"><div class="adm-pl-wh"><b>${esc((def && def.title) || "ข้อมูล")} · ${esc(WH.name)}</b><button class="btn sm" data-cancel>✕</button></div><div class="adm-wh-b">${body}</div></div>`;
  for (const [id, v] of Object.entries(typed)) { const e = $(id); if (e) { e.value = v; e.dataset.typed = "1"; } }
  box.querySelector(".adm-wh-b").scrollTop = top;
  if (foc && $(foc[0])) { $(foc[0]).focus(); try { $(foc[0]).setSelectionRange(foc[1], foc[1]); } catch { /* ช่องแบบอื่น */ } }
}
const whoVal = (id) => { const e = $(id); return e ? String(e.value).trim() : ""; };
function whoClear() { for (const e of $("sheet-box").querySelectorAll("[data-typed]")) delete e.dataset.typed; }
$("sheet").addEventListener("input", (e) => {
  if (!whoUp() || !e.target.id) return;
  e.target.dataset.typed = "1";
  const def = (EXT[WH.id] || {}).who, d = S.extData[WH.id];
  if (def && def.input && d && d.who && def.input(e.target, d.who, d)) drawWho();
});
$("sheet").addEventListener("click", (e) => {
  const b = e.target.closest("[data-wh]"); if (!b || b.disabled || !whoUp()) return;
  const def = (EXT[WH.id] || {}).who, d = S.extData[WH.id]; if (!def || !d || !d.who) return;
  if (b.dataset.ask && WH.ask !== b) {   // ปุ่มอันตราย: กดครั้งแรกแค่ถาม
    if (WH.ask && WH.ask.isConnected) { WH.ask.textContent = WH.ask.dataset.was; WH.ask.classList.remove("sure"); }
    WH.ask = b; b.dataset.was = b.textContent; b.textContent = b.dataset.ask; b.classList.add("sure"); return;
  }
  WH.ask = null;
  const [k, ...v] = b.dataset.wh.split("|"), r = def.act(k, v, d.who, d, whoVal);
  if (r === true) return drawWho();
  if (r !== false) { whoClear(); pxSoon(); }
});

// ---------------------------------------------------------------------
// 🎒 หน้าต่าง ดูกระเป๋า: กล่องแอดมิน ↔ กระเป๋าผู้เล่น (ลากข้ามกล่อง)
// ---------------------------------------------------------------------
const BX = { on: "", id: "", title: "", d: null, sel: null, n: 1, q: { adm: "", ply: "" } };
const GV = { cat: "", q: "", sel: "", n: 1 };
const sheetUp = () => !$("sheet").classList.contains("hidden") && !!$("sheet-box").querySelector("[data-bx-win]");
function bagWin(mode, id, title) {
  Object.assign(BX, { on: mode, id: String(id), title, d: null, sel: null, n: 1, q: { adm: "", ply: "" } });
  openSheet(`<div data-bx-win="${mode}"><div class="empty">กำลังโหลด…</div></div>`, () => false);
  $("sheet-box").classList.add(mode === "give" ? "adm-pl-gw" : "adm-pl-bw");
  emit("bagOpen", { targetId: id, mode });
}
const openBox = (id, title) => bagWin("box", id, title);
function openGive(id, title) { Object.assign(GV, { cat: "", q: "", sel: "", n: 1 }); emit("giveList"); bagWin("give", id, title); }
const cell = (x, side, sel, badge) => `<div class="adm-pl-cell${sel ? " sel" : ""}${badge ? " new" : ""}${x.fixed || x.gone ? " fix" : ""}" data-bx-cell="${side}" data-id="${esc(x.id)}" title="${esc(x.label)}${x.fixed ? " (ของติดตัว ย้ายไม่ได้)" : ""}">${giveThumb(x)}<i>${pxNum(x.count)}</i>${badge ? `<em>+${badge}</em>` : ""}</div>`;
const cells = (l, side, min, cols) => { const q = (BX.q[side] || "").trim().toLowerCase(), hit = l.filter((x) => !q || `${x.label} ${x.id}`.toLowerCase().includes(q)), done = BX.d && BX.d.done; const n = Math.max(min, Math.ceil(hit.length / cols) * cols);
  return hit.map((x) => cell(x, side, BX.sel && BX.sel.side === side && BX.sel.id === x.id, BX.on === "give" && done && done.id === x.id ? done.n : 0)).join("") + `<div class="adm-pl-cell no"></div>`.repeat(Math.max(0, n - hit.length)); };
const bxFind = (side, id) => ((side === "adm" ? BX.d.box : BX.d.items) || []).find((x) => x.id === id);
function boxFoot() {
  const s = BX.sel, x = s && bxFind(s.side, s.id);
  if (!x) return `<span class="mu">กดไอเท็มเพื่อเลือก หรือลากข้ามกล่อง</span>`;
  const a = (bxFind("adm", s.id) || {}).count || 0, b = (bxFind("ply", s.id) || {}).count || 0, out = s.side === "adm", ok = out ? BX.d.canGive && !x.gone : BX.d.canTake && !x.fixed;
  return `<span class="adm-pl-big">${giveThumb(x)}</span><span><b>${esc(x.label)}</b><small>${esc(BX.d.name)} มี ${pxNum(b)} · กล่องแอดมินมี ${pxNum(a)}</small></span>${ok ? `<input id="adm-pl-n" class="in" data-keep="no" inputmode="numeric" value="${BX.n}"><button data-bx="all">ทั้งหมด</button><button class="g" data-bx="move">${out ? "ให้ผู้เล่น ➡" : "⬅ เก็บเข้ากล่อง"}</button>` : `<span class="mu adm-pl-r0">${x.gone ? "ไอเท็มนี้ถูกลบออกจากระบบแล้ว" : x.fixed ? "ของติดตัว ย้ายไม่ได้" : "คุณไม่มีสิทธิ์ย้ายของชิ้นนี้"}</span>`}`;
}
function drawBox() {
  const d = BX.d, box = (side, t, sub, l) => `<div class="adm-pl-bx ${side}" data-bx-side="${side}"><div class="adm-pl-bh"><b>${t}</b><span>${sub}</span></div><input class="in" data-bx-q="${side}" data-keep="no" placeholder="🔍 ค้นหา" value="${esc(BX.q[side])}" autocomplete="off"><div class="adm-pl-bg" id="adm-pl-g-${side}">${cells(l, side, 20, 5)}</div></div>`;
  const keep = ["adm", "ply"].map((s) => { const e = $(`adm-pl-g-${s}`); return e ? e.scrollTop : 0; });
  $("sheet-box").innerHTML = `<div data-bx-win="box"><div class="adm-pl-wh"><b>ย้ายของกับ ${esc(BX.title)}</b><button class="btn sm" data-cancel>✕</button></div><div class="adm-pl-b2">${box("adm", "📦 กล่องแอดมิน", "ใช้ร่วมกันทุกคน", d.box)}${box("ply", `🎒 ${esc(d.name)}`, `⚖️ ${pxNum(d.weight)} / ${pxNum(d.maxWeight)}`, d.items)}</div><div class="adm-pl-ft" id="adm-pl-ft">${boxFoot()}</div><div class="adm-pl-tip">ลาก = เลือกจำนวน · กด Shift แล้วลาก = ย้ายทั้งหมด</div></div>`;
  ["adm", "ply"].forEach((s, i) => { $(`adm-pl-g-${s}`).scrollTop = keep[i]; });
}
function boxData(d) {
  if (BX.on !== "box" || String(d.sid) !== BX.id || !sheetUp()) return;
  BX.d = d; const s = BX.sel, x = s && bxFind(s.side, s.id);
  if (s && !x) BX.sel = null; else if (x) BX.n = Math.min(BX.n, x.count);
  drawBox();
}
function bxSelect(side, id) { const x = bxFind(side, id); if (!x) return; BX.sel = { side, id }; BX.n = 1; drawBox(); }
function bxMove(side, id, n) { emit("bagMove", { targetId: BX.id, dir: side === "adm" ? "out" : "in", itemId: id, qty: n }); pxSoon(); }
const bxFix = (x, side) => x.fixed || (side === "adm" ? x.gone || !BX.d.canGive : !BX.d.canTake);

// ---------------------------------------------------------------------
// 🎁 หน้าต่าง ให้ไอเท็ม: รายการไอเท็ม + กระเป๋าผู้เล่น (คนละหน้าต่าง)
// ---------------------------------------------------------------------
const gvItem = () => ((S.give || {}).items || []).find((x) => x.id === GV.sel);
const gvHave = (id) => ((BX.d && bxFind("ply", id)) || {}).count || 0;
function giveGrid() {
  const q = GV.q.trim().toLowerCase(), hit = ((S.give || {}).items || []).filter((i) => (!GV.cat || i.category === GV.cat) && (!q || `${i.label} ${i.id}`.toLowerCase().includes(q)));
  return hit.slice(0, 120).map((i) => `<div class="adm-pl-it${GV.sel === i.id ? " sel" : ""}" data-gv="sel:${esc(i.id)}" title="${esc(i.id)}">${giveThumb(i)}<small>${esc(i.label)}</small></div>`).join("") + (hit.length > 120 ? `<div class="mu adm-pl-wide">แสดง 120 จาก ${hit.length} ชิ้น · พิมพ์ค้นหาเพื่อดูชิ้นอื่น</div>` : "") || `<div class="empty adm-pl-wide">ไม่พบไอเท็ม</div>`;
}
function giveFoot() {
  const x = gvItem(); if (!x) return `<span class="mu">กดรูปไอเท็มที่จะให้</span>`;
  return `<span class="adm-pl-big">${giveThumb(x)}</span><span><b>${esc(x.label)}</b><small>${esc(BX.d.name)} มีอยู่ ${pxNum(gvHave(x.id))} ชิ้น</small></span><input id="adm-pl-n" class="in" data-keep="no" inputmode="numeric" value="${GV.n}"><button data-gv="max">เต็มสแต็ก</button><button class="g" data-gv="give">ให้</button>`;
}
function drawGive() {
  const g = S.give, d = BX.d; if (!g || !d) return;
  if (!g.available) { $("sheet-box").innerHTML = `<div data-bx-win="give"><div class="empty">ไม่พบระบบกระเป๋า (Portkey_Bag)</div></div>`; return; }
  const n = {}; for (const i of g.items || []) n[i.category] = (n[i.category] || 0) + 1;
  const cats = [["", "ทั้งหมด", (g.items || []).length]].concat((g.cats || []).filter((c) => n[c.id]).map((c) => [c.id, c.label, n[c.id]]));
  const top = $("adm-pl-gg") ? $("adm-pl-gg").scrollTop : 0;
  $("sheet-box").innerHTML = `<div data-bx-win="give"><div class="adm-pl-wh"><b>ให้ไอเท็ม ${esc(BX.title)}</b><button class="btn sm" data-cancel>✕</button></div><div class="adm-pl-gv"><div class="adm-pl-gc">${cats.map(([id, l, k]) => `<button class="${GV.cat === id ? "on" : ""}" data-gv="cat:${esc(id)}">${esc(l)}<i>${k}</i></button>`).join("")}</div><div><input id="adm-pl-gq" class="in" data-keep="no" placeholder="🔍 ค้นหาชื่อหรือรหัสไอเท็ม" value="${esc(GV.q)}" autocomplete="off"><div class="adm-pl-gg" id="adm-pl-gg">${giveGrid()}</div></div></div><div class="adm-pl-ft" id="adm-pl-ft">${giveFoot()}</div></div>`;
  $("adm-pl-gg").scrollTop = top;
  let w = $("adm-pl-win2"); if (!w) { w = document.createElement("div"); w.id = "adm-pl-win2"; w.className = "box adm-pl-w2"; $("sheet").appendChild(w); }
  const done = d.done && (d.items.find((x) => x.id === d.done.id) || {}).label;
  w.innerHTML = `<div class="adm-pl-bh ply"><b>🎒 กระเป๋า ${esc(d.name)}</b><span>⚖️ ${pxNum(d.weight)} / ${pxNum(d.maxWeight)}</span></div><div class="adm-pl-bg four">${cells(d.items, "see", 20, 4)}</div><div class="adm-pl-ok">${done ? `✓ ให้ ${esc(done)} ×${d.done.n} แล้ว` : ""}</div>`;
}
function giveData(d) { if (BX.on !== "give" || String(d.sid) !== BX.id || !sheetUp()) return; BX.d = d; drawGive(); }
DATA_IN.give = (d) => { S.give = d; if (BX.on === "give" && sheetUp()) drawGive(); else if (["give", "dash", "players"].includes(S.page)) renderAll(); };
const qtyIn = () => Math.max(1, Math.trunc(Number(String(($("adm-pl-n") || {}).value || "1").replace(/[, ]/g, ""))) || 1);

let bxDrag = null;
$("sheet").addEventListener("mousedown", (e) => {
  const c = BX.on === "box" && e.button === 0 && e.target.closest("[data-bx-cell]"); if (!c || !BX.d) return;
  e.preventDefault(); bxDrag = { side: c.dataset.bxCell, id: c.dataset.id, x: e.clientX, y: e.clientY, el: null };
});
document.addEventListener("mousemove", (e) => {
  const g = bxDrag; if (!g) return;
  if (!g.el) {
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
    const x = bxFind(g.side, g.id); if (!x || bxFix(x, g.side)) { bxDrag = null; return; }
    g.el = document.createElement("div"); g.el.className = "adm-pl-gh"; g.el.innerHTML = `${giveThumb(x)}<i>${pxNum(x.count)}</i>`; document.body.appendChild(g.el);
  }
  g.el.style.left = `${e.clientX - 27}px`; g.el.style.top = `${e.clientY - 27}px`;
});
document.addEventListener("mouseup", (e) => {
  const g = bxDrag; bxDrag = null; if (!g) return;
  if (g.el) g.el.remove();
  if (!sheetUp() || !BX.d) return;
  if (!g.el) return bxSelect(g.side, g.id);
  const to = document.elementFromPoint(e.clientX, e.clientY), side = to && to.closest("[data-bx-side]"), x = bxFind(g.side, g.id);
  if (!side || side.dataset.bxSide === g.side || !x) return;
  if (e.shiftKey || x.count === 1) return bxMove(g.side, g.id, x.count);
  bxSelect(g.side, g.id); const n = $("adm-pl-n"); if (n) { n.focus(); n.select(); } toast("ใส่จำนวน แล้วกด Enter หรือกดปุ่ม");
});
$("sheet").addEventListener("click", (e) => {
  const b = e.target.closest("[data-bx],[data-gv]"); if (!b || !BX.d) return;
  if (b.dataset.bx) {
    const s = BX.sel, x = s && bxFind(s.side, s.id); if (!x) return;
    if (b.dataset.bx === "all") { BX.n = x.count; $("adm-pl-n").value = x.count; return; }
    return bxMove(s.side, s.id, Math.min(x.count, qtyIn()));
  }
  const k = b.dataset.gv.split(":")[0], v = b.dataset.gv.slice(k.length + 1), x = gvItem();
  if (k === "cat") { GV.cat = v; return drawGive(); }
  if (k === "sel") { GV.sel = v; GV.n = 1; return drawGive(); }
  if (k === "max" && x) { GV.n = Math.max(1, (x.max || 10) - gvHave(x.id)); $("adm-pl-n").value = GV.n; return; }
  if (k === "give" && x) { GV.n = qtyIn(); emit("bagGive", { targetId: BX.id, itemId: x.id, qty: GV.n }); pxSoon(); }
});
$("sheet").addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "adm-pl-n") { if (BX.on === "give") GV.n = qtyIn(); else BX.n = qtyIn(); }
  if (t.id === "adm-pl-gq") { GV.q = t.value; $("adm-pl-gg").innerHTML = giveGrid(); }
  if (t.dataset.bxQ) { const s = t.dataset.bxQ; BX.q[s] = t.value; $(`adm-pl-g-${s}`).innerHTML = cells(s === "adm" ? BX.d.box : BX.d.items, s, 20, 5); }
});
$("sheet").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "adm-pl-n") { const b = $("adm-pl-ft").querySelector(".g"); if (b) b.click(); } });
