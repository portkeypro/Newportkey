// =====================================================================
// SIXSKI_Admin v1.14.0: หน้า แจกของ · รายชื่อแบน (แบนอยู่ / ใบเตือน / เพิ่งออกไป) · กิจกรรมแอดมิน · เครื่องมือในหน้า ผู้เล่น
// โหลดต่อจาก app.js (ใช้ S, RENDER, row, openSheet ... ร่วมกัน) · หน้าจอแค่แสดงผล สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
const chips = (list, cur, key) => `<div class="tabs pl-wrap">${list.map(([v, l]) => `<button class="${String(v) === String(cur) ? "on" : ""}" data-md="${key}" data-v="${esc(v)}">${esc(l)}</button>`).join("")}</div>`;
const since = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "เมื่อกี้" : m < 60 ? `${m} นาทีก่อน` : m < 1440 ? `${Math.round(m / 60)} ชม.ก่อน` : `${Math.round(m / 1440)} วันก่อน`; };
const leftText = (ms) => { const h = Math.max(1, Math.ceil(ms / 36e5)); return h > 24 ? `อีก ${Math.floor(h / 24)} วัน${h % 24 ? ` ${h % 24} ชม.` : ""}` : `อีก ${h} ชม.`; };
const playerSel = () => S.players.find((p) => String(p.id) === String(S.sel)) || null;
/** จัดการคนนี้ได้ไหม (ตัวเอง หรือยศต่ำกว่า) */
const mayManage = (p) => !!p && (String(p.id) === String(S.me.id) || (S.head ? p.lv > 0 : S.lv < (p.lv ?? 99)));

// ---------------------------------------------------------------------
// 🎁 แจกของ: ไอเทม / เงิน (Portkey_Bag) · คัมภีร์ (Portkey_Skills) · สกินไม้ (Portkey_School) · บัตรนักเรียน (Portkey_studenid)
// ---------------------------------------------------------------------
const GP = { who: "", tab: "item", cat: "", q: "", sign: "1", n: 1, sk: "spell", style: "", handle: "", asked: 0 };
const GIVE_EXT = { scroll: "skills", skin: "wand", card: "studenid" }; // แท็บ -> หน้าเสริมที่ให้ข้อมูล
const giveTabsList = () => [["item", "🎒 ไอเทม", can("bagItems")], ["money", "💰 เงิน", can("bagMoney")], ["scroll", "📜 คัมภีร์", !!S.exts.skills], ["skin", "🪄 สกินไม้", !!S.exts.wand], ["card", "🪪 บัตรนักเรียน", !!S.exts.studenid]].filter((t) => t[2]);
PAGES.give = { show: () => giveTabsList().length > 0 };
const giveImg = (p) => (!p ? "" : /^(https?:|\/|data:|fw:)/.test(p) ? p : typeof window.PKBagImg === "function" ? window.PKBagImg(p) : `/Portkey_Bag/ui/${p}`);
const giveThumb = (it) => (it.image ? `<img src="${esc(giveImg(it.image))}" alt="" loading="lazy" data-fb="${esc(it.icon || "📦")}">` : `<span class="gi-ic">${esc(it.icon || "📦")}</span>`);
// รูปโหลดไม่ได้ = ใช้ไอคอนแทน
document.addEventListener("error", (e) => { const im = e.target; if (!im || !im.matches || !im.matches("#content .pl-grid img[data-fb]")) return; const s = document.createElement("span"); s.className = "gi-ic"; s.textContent = im.dataset.fb; im.replaceWith(s); }, true);
const giveCount = (max) => `<span class="pl-num"><button class="btn sm" data-md="n" data-v="-1" ${GP.n <= 1 ? "disabled" : ""}>−</button><input id="gp-n" class="in" data-keep="no" inputmode="numeric" value="${GP.n}" data-max="${max}" style="width:62px;text-align:center"><button class="btn sm" data-md="n" data-v="1" ${GP.n >= max ? "disabled" : ""}>＋</button></span>`;
const giveSign = () => chips([["1", "ให้"], ["-1", "หักคืน"]], GP.sign, "sign");
function giveItems() {
  const q = GP.q.trim().toLowerCase(), hit = ((S.give || {}).items || []).filter((i) => (!GP.cat || i.category === GP.cat) && (!q || `${i.label} ${i.id}`.toLowerCase().includes(q)));
  return `<div class="pl-grid">${hit.slice(0, 60).map((i) => `<button class="gi" data-md="item" data-v="${esc(i.id)}" title="${esc(i.id)}">${giveThumb(i)}<span>${esc(i.label)}</span></button>`).join("") || `<div class="empty">ไม่พบไอเทม</div>`}</div>${hit.length > 60 ? `<div class="sec">แสดง 60 จาก ${hit.length} ชิ้น · พิมพ์ค้นหาเพื่อดูชิ้นอื่น</div>` : ""}`;
}
const extWait = (id) => (S.extData[id] === undefined ? `<div class="empty">กำลังโหลด…</div>` : `<div class="empty">คุณไม่มีสิทธิ์แจกส่วนนี้ หรือระบบยังไม่เปิด</div>`);
const GIVE_BODY = {
  item() {
    const g = S.give;
    if (!g) return `<div class="empty">กำลังโหลดรายการไอเทม…</div>`;
    if (!g.available) return `<div class="empty">ไม่พบระบบกระเป๋า (Portkey_Bag)<br><span class="mu">resource อาจยังไม่เปิด</span></div>`;
    const cats = (g.cats || []).filter((c) => (g.items || []).some((i) => i.category === c.id));
    return `<div class="pl-bar">${giveSign()}<span class="mu">จำนวน</span>${giveCount(999)}</div>
      <div class="pl-q"><input id="gp-q" class="in" data-keep="no" placeholder="🔍 ค้นหาชื่อไอเทม" value="${esc(GP.q)}" autocomplete="off"></div>
      ${chips([["", "ทั้งหมด"]].concat(cats.map((c) => [c.id, `${c.icon || ""} ${c.label}`.trim()])), GP.cat, "cat")}
      <div class="sec">กดรูปไอเทม = ${GP.sign === "1" ? "ให้" : "หักคืน"}ทันที ครั้งละ <b id="gp-nn">${GP.n}</b> ชิ้น</div><div id="gp-items">${giveItems()}</div>`;
  },
  money() {
    const g = S.give || {};
    return `<div class="pl-bar">${giveSign()}</div>` + [["s", "💰", g.currency || "ซิกเกิ้ล"], ["g", "🪙", g.galleonName || "เกลเลียน"]].map(([k, ic, name]) =>
      row("", `<span class="ic">${ic}</span>`, esc(name), "", `<input id="gp-m-${k}" class="in" inputmode="numeric" placeholder="จำนวน" style="width:120px;text-align:right"><button class="btn p" data-md="money" data-v="${k}">${GP.sign === "1" ? "ให้" : "หัก"}</button>`, false)).join("");
  },
  scroll() {
    const x = S.extData.skills; if (!x || !x.perms || !x.perms.skillsScroll) return extWait("skills");
    if (!x.bag) return `<div class="empty">แจกคัมภีร์ไม่ได้ ไม่พบระบบกระเป๋า</div>`;
    const sp = GP.sk === "spell", list = sp ? x.spells.filter((s) => s.scroll) : x.talents;
    // Portkey_Skills 1.8.0: แยกตามชั้นปี · รุ่นเก่ากว่าไม่มีข้อมูลชั้นปี = แยกตามหมวดเหมือนเดิม
    const groups = list.some((s) => s.y1 !== undefined) ? [["ปี 1", (s) => s.y1], ["ปี 2 ถึงปี 7", (s) => !s.y1]] : Object.entries((sp ? x.spellCats : x.talentCats) || {}).map(([cat, label]) => [label, (s) => s.cat === cat]);
    return `<div class="pl-bar">${chips([["spell", "🪄 คาถา"], ["talent", "📘 Talent"]], GP.sk, "sk")}<span class="mu">จำนวน</span>${giveCount(10)}</div>` + groups.map(([label, test]) => {
      const L = list.filter(test);
      return L.length ? `<div class="sec h">${esc(label)}</div>` + L.map((s) => row("", `<span class="ic">${sp ? (s.forbidden ? "☠️" : "📜") : "📘"}</span>`, `คัมภีร์ ${esc(s.en)}`, `${esc(s.th)}${s.lv ? ` · ต้องเลเวล ${s.lv} ขึ้นไป` : ""}`, `<button class="btn sm" data-md="scroll" data-v="${esc(s.key)}">ให้</button>`, false)).join("") : "";
    }).join("");
  },
  skin() {
    const x = S.extData.wand; if (!x || !x.styles) return extWait("wand");
    const opt = (l, cur) => l.flatMap((s) => s.colors.map((c) => `<option value="${esc(c.code)}" ${c.code === cur ? "selected" : ""}>${esc(`${s.name} ${c.name || ""}`)}</option>`)).join("");
    return row("", `<span class="ic">🪄</span>`, "ทรงไม้", "", `<select id="gp-style" class="in">${opt(x.styles, GP.style)}</select>`, false) + row("", `<span class="ic">✋</span>`, "ด้าม", "", `<select id="gp-handle" class="in">${opt(x.handles, GP.handle)}</select>`, false)
      + `<div class="pl-end"><button class="btn p" data-md="skin">🎁 ให้สกินไม้</button></div>`;
  },
  card() {
    if (!S.extData.studenid) return extWait("studenid");
    return row("", `<span class="ic">🪪</span>`, "บัตรนักเรียน", "สำหรับคนที่ทำบัตรหาย · มีบัตรอยู่แล้วจะไม่แจกซ้ำ", `<button class="btn p" data-md="card">ให้บัตร</button>`, false)
      + row("", `<span class="ic">👥</span>`, "ทุกคนที่ยังไม่มีบัตร", "เฉพาะคนออนไลน์ที่มีบ้านแล้ว", `<button class="btn" data-md="cardAll">ให้ทั้งหมด</button>`, false);
  },
};
const giveTarget = () => S.players.find((p) => String(p.id) === GP.who) || null;
RENDER.give = () => {
  const T = giveTabsList(); if (!T.some((t) => t[0] === GP.tab)) GP.tab = T.length ? T[0][0] : "item";
  let t = giveTarget(); if (!t) { t = S.players.find((p) => String(p.id) === String(S.me.id)) || S.players[0]; GP.who = t ? String(t.id) : ""; }
  if (!t) return `<div class="empty">ไม่มีผู้เล่นออนไลน์</div>`;
  giveNeed();
  return `<div class="card"><div class="sec h">ให้ใคร</div>
      <div class="pl-bar"><select id="gp-who" class="in">${S.players.map((p) => `<option value="${esc(p.id)}" ${String(p.id) === GP.who ? "selected" : ""}>${esc(oneLine(p))}</option>`).join("")}</select>
      ${can("bagView") ? `<button class="btn" data-md="bag" ${mayManage(t) ? "" : "disabled"}>🎒 ดูกระเป๋า</button>` : ""}</div></div>
    <div class="pl-sp">${chips(T, GP.tab, "gtab")}</div>${mayManage(t) ? GIVE_BODY[GP.tab]() : `<div class="empty">แจกให้คนที่ยศเท่าหรือสูงกว่าคุณไม่ได้</div>`}`;
};
// ข้อมูลของแท็บที่เปิดอยู่: ขอครั้งเดียวต่อการเปิดหน้า
function giveNeed() {
  const id = GIVE_EXT[GP.tab];
  if (id && S.extData[id] === undefined && Date.now() - GP.asked > 3000) { GP.asked = Date.now(); emit("xGet", { ext: id, opts: {} }); }
}
/** เปิดหน้า แจกของ ที่แท็บนี้ (ปุ่มลัดจากหน้าอื่น) */
function goGive(tab, who) { if (tab) GP.tab = tab; if (who) GP.who = String(who); go("give"); }

// ---------------------------------------------------------------------
// 👥 หน้า ผู้เล่น: ค้นหา + เตือน / ประวัติ / แบนมีกำหนด
// ---------------------------------------------------------------------
const MD = { pq: "", tab: "ban", len: "1440", aq: "", cat: "", sys: false };
function filterPlayers() {
  const q = MD.pq.trim().toLowerCase(); let n = 0;
  for (const el of $("content").querySelectorAll(".pl[data-pl]")) {
    const p = S.players.find((x) => String(x.id) === el.dataset.pl), hit = !q || (p && (`${p.nickname} ${p.sub || ""} ${p.rank}`.toLowerCase().includes(q) || String(p.id) === q));
    el.style.display = hit ? "" : "none"; if (hit) n++;
  }
  const e = $("md-none"); if (e) e.classList.toggle("hidden", !(q && !n));
}
const LENS = [["60", "1 ชม."], ["1440", "1 วัน"], ["4320", "3 วัน"], ["10080", "7 วัน"], ["43200", "30 วัน"], ["0", "ถาวร"]];
const WHYS = ["ก่อกวนผู้เล่นอื่น", "พูดจาไม่สุภาพ", "ใช้โปรแกรมช่วยเล่น", "ใช้บั๊กหาประโยชน์"];
const lenChips = () => `<div class="tabs pl-wrap">${LENS.map(([v, l]) => `<button class="${v === MD.len ? "on" : ""}" data-pick="len:${v}">${l}</button>`).join("")}</div>`;
const banEnd = () => (MD.len === "0" ? "แบนถาวร จนกว่าแอดมินจะปลด" : `ปลดเองเมื่อ ${fmtAt(Date.now() + MD.len * 60000)} น.`);
const whyBox = `<div class="pl-links">${WHYS.map((w) => `<button class="btn sm" data-pick="why:${w}">${w}</button>`).join("")}</div><input id="md-why" class="in" data-keep="no" maxlength="200" placeholder="เหตุผล (ผู้เล่นจะเห็น)" autocomplete="off">`;
function whyPick(v) {
  if (v == null) { const r = $("md-why").value.trim(); if (!r) { $("md-why").classList.add("bad"); toast("ใส่เหตุผลก่อน", false); } return r; }
  if (v.startsWith("why:")) $("md-why").value = v.slice(4);
  if (v.startsWith("len:")) { MD.len = v.slice(4); $("md-len").innerHTML = lenChips(); $("md-end").textContent = banEnd(); }
  return null;
}
/** who = { name, id } (ออนไลน์) หรือ { name, acc } (เพิ่งออกไป) */
function banSheet(who) {
  openSheet(`<h4>🚫 แบน ${esc(who.name)}${nmSub(who.sub)}</h4><p>${who.warns ? `เคยโดนเตือน ${who.warns} ครั้ง · ` : ""}แบนทั้งบัญชี Steam Epic และเครื่อง</p>
    <div id="md-len">${lenChips()}</div><p id="md-end">${banEnd()}</p>${whyBox}
    ${who.id ? `<label class="askchk pl-chk"><input type="checkbox" id="ask-ip"> แบน IP ด้วย (คนในบ้านเดียวกันอาจเข้าไม่ได้)</label>` : ""}
    <div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn d" data-ok>ยืนยันแบน</button></div>`, (v) => {
    const reason = whyPick(v); if (!reason) return false;
    if (who.id) emit("ban", { targetId: who.id, reason, mins: Number(MD.len), ip: !!($("ask-ip") && $("ask-ip").checked) });
    else emit("banLeft", { acc: who.acc, reason, mins: Number(MD.len) });
  });
}
function warnSheet(p) {
  openSheet(`<h4>⚠️ เตือน ${esc(p.nickname)}${nmSub(p.sub)}</h4><p>${p.warns ? `ครั้งนี้เป็นครั้งที่ ${p.warns + 1}` : "ครั้งแรก"} · ข้อความขึ้นบนจอผู้เล่น และเก็บเป็นประวัติ</p>${whyBox}
    <div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn p" data-ok>ส่งใบเตือน</button></div>`, (v) => {
    const reason = whyPick(v); if (!reason) return false;
    emit("warn", { targetId: p.id, reason }); setTimeout(() => emit("refreshPlayers"), 500);
  });
}
const PUNISH_ICON = { warn: "⚠️", kick: "👢", ban: "🚫", unban: "✅" };
function histSheet(h) {
  openSheet(`<h4>📋 ประวัติของ ${esc(h.name)}${nmSub(h.sub)}</h4><p>โดนเตือน ${h.warns} ครั้ง</p><div class="pl-hist">${(h.rows || []).map((x) => row("", `<span class="ic">${PUNISH_ICON[x.type] || "•"}</span>`, esc(x.text), `${x.reason ? `เหตุผล: ${esc(x.reason)} · ` : ""}โดย ${esc(x.by === "console" ? "ระบบ" : x.by)}`, `<span class="v">${since(x.t)}</span>`, false)).join("") || `<div class="empty">ไม่มีประวัติ</div>`}</div>
    <div class="ba"><button class="btn" data-cancel>ปิด</button></div>`, () => false);
  $("sheet-box").classList.add("wide");
}

// ---------------------------------------------------------------------
// 🚫 รายชื่อแบน
// ---------------------------------------------------------------------
const ID_TH = { steam: "Steam", epic: "Epic", hw: "เครื่อง", ip: "IP" };
const histBtn = (acc) => `<button class="btn sm" data-md="hist" data-v="${esc(acc)}">ประวัติ</button>`;
const BAN_BODY = {
  ban: () => (S.bans || []).map((b) => row("", `<span class="ic">🚫</span>`, `${esc(b.name)} <span class="tag pl-len${b.until ? "" : " ever"}">${b.until ? leftText(b.until - Date.now()) : "ถาวร"}</span>${nmSub(b.sub)}`,
    `เหตุผล: ${esc(b.reason || "-")} · โดย ${esc(b.by || "-")} · ${b.at ? fmtAt(b.at) : "-"}${b.until ? ` · ปลดเอง ${fmtAt(b.until)}` : ""}<br><span class="mu">${esc(b.acc.slice(0, 8))}… · แบน: บัญชี${(b.has || []).map((k) => " · " + (ID_TH[k] || k)).join("")}${b.ipBan && !(b.has || []).includes("ip") ? " · IP (รอเก็บ)" : ""}${b.alts ? ` · บัญชีอื่น ${b.alts}` : ""}${b.tries ? ` · พยายามเข้า ${b.tries} ครั้ง` : ""}</span>`,
    `${histBtn(b.acc)} <button class="btn sm" data-unban="${esc(b.acc)}" data-name="${esc(b.name)}">ปลดแบน</button>`, false)).join("") || `<div class="empty">✅ ไม่มีใครถูกแบน</div>`,
  warn: () => ((S.mods || {}).warns || []).map((w) => row("", `<span class="ic">⚠️</span>`, `${esc(w.name)} <span class="mu">เตือนแล้ว ${w.n} ครั้ง</span>${nmSub(w.sub)}`, `${esc(w.reason)} · โดย ${esc(w.by)} · ${since(w.t)}`, histBtn(w.acc), false)).join("") || `<div class="empty">ยังไม่มีใบเตือน</div>`,
  left: () => `<div class="sec">คนที่ออกไปใน 24 ชม. ยังแบนหรือดูประวัติได้</div>` + (((S.mods || {}).left || []).map((l) => row("", `<span class="ic">🚪</span>`, `${esc(l.name)}${l.warns ? ` <span class="mu">เตือน ${l.warns} ครั้ง</span>` : ""}${nmSub(l.sub)}`, `ออกไป ${since(l.t)}`, `${histBtn(l.acc)} <button class="btn sm d" data-md="banLeft" data-v="${esc(l.acc)}">🚫 แบน</button>`, false)).join("") || `<div class="empty">ไม่มีคนเพิ่งออก</div>`),
};
RENDER.bans = () => {
  const m = S.mods || { warns: [], left: [] };
  const T = [["ban", `🚫 แบนอยู่ (${(S.bans || []).length})`, can("ban")], ["warn", `⚠️ ใบเตือน (${(m.warns || []).length})`, true], ["left", `🚪 เพิ่งออกไป (${(m.left || []).length})`, can("ban")]].filter((t) => t[2]);
  if (!T.some((t) => t[0] === MD.tab)) MD.tab = T[0][0];
  return `${chips(T, MD.tab, "tab")}<div class="sec"><span class="grow">${{ ban: "ปลดแล้วเข้าได้ทันที · แบบมีกำหนดครบแล้วปลดเอง", warn: "ใหม่สุดอยู่บน", left: "" }[MD.tab]}</span><button class="btn sm" data-refresh="bans">↻ รีเฟรช</button></div>${BAN_BODY[MD.tab]()}`;
};

// ---------------------------------------------------------------------
// 📜 กิจกรรมแอดมิน: โหลดทีละ 50 รายการ · ค้นหาและกรองที่เซิร์ฟ
// ---------------------------------------------------------------------
const ACT_CATS = [["", "ทั้งหมด"], ["punish", "🚫 ลงโทษ"], ["give", "🎁 แจกของ"], ["school", "🎓 โรงเรียน"], ["player", "👤 ผู้เล่น"], ["world", "🗺 ระบบ / ไอเทม"]];
const AC = { rows: null, total: 0, more: false, busy: 0 };
function actAsk(before) { AC.busy = Date.now(); emit("activity", { q: MD.aq.trim(), cat: MD.cat, sys: MD.sys, before: before || 0 }); }
function actList() {
  if (!AC.rows) return `<div class="empty">กำลังโหลด…</div>`;
  const now = new Date(), yest = new Date(now - 864e5).toDateString(), today = now.toDateString();
  let day = "";
  return `<div class="sec">พบ ${AC.total} รายการ</div>` + (AC.rows.map((a) => {
    const d = new Date(a.t), k = d.toDateString();
    const head = k === day ? "" : `<div class="sec h">${k === today ? "วันนี้" : k === yest ? "เมื่อวาน" : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`}</div>`; day = k;
    return head + row("", `<span class="ic">${a.icon}</span>`, esc(a.text), `${a.by === "console" ? "ระบบทำเอง" : `โดย ${esc(a.by)}`}${a.sub ? ` · <span title="${esc(a.sub)}">${esc(a.sub)}</span>` : ""}`, `<span class="v">${pad(d.getHours())}:${pad(d.getMinutes())}</span>`, false);
  }).join("") || `<div class="empty">ไม่พบรายการที่ค้นหา</div>`) + (AC.more ? `<div class="add" data-md="more">โหลดเพิ่ม</div>` : "");
}
RENDER.activity = () => `<div class="pl-q"><input id="md-aq" class="in" data-keep="no" placeholder="🔍 ค้นหาชื่อแอดมิน ผู้เล่น ไอเทม หรือเหตุผล" value="${esc(MD.aq)}" autocomplete="off"></div>
  ${chips(ACT_CATS, MD.cat, "acat")}${row("", `<span class="ic">⚙️</span>`, "แสดงรายการของระบบและการเล่นปกติ", "เช่น ผู้เล่นซื้อของ ตกปลา หรือระบบเพิ่มไอเทมเอง", sw(MD.sys, 'data-md="sys"'), false)}<div id="md-list">${actList()}</div>`;
function drawAct() { const el = $("md-list"); if (el && S.page === "activity") { el.innerHTML = actList(); return true; } return false; }
function onActivity(d) {
  d = d || {};
  if ((d.q || "") !== MD.aq.trim().toLowerCase().slice(0, 60) || (d.cat || "") !== MD.cat || !!d.sys !== MD.sys) return; // คำตอบของคำค้นเก่า
  AC.busy = 0; AC.total = d.total || 0; AC.more = !!d.more;
  AC.rows = d.before ? (AC.rows || []).concat(d.rows || []) : d.rows || [];
  drawAct();
}
const actMore = () => { if (AC.more && AC.rows && AC.rows.length && Date.now() - AC.busy > 1500) actAsk(AC.rows[AC.rows.length - 1].t); };
$("content").addEventListener("scroll", () => { const c = $("content"); if (S.page === "activity" && c.scrollHeight - c.scrollTop - c.clientHeight < 200) actMore(); });

// ---------------------------------------------------------------------
// 🎓 ชุดนักเรียน: ทุกปี = ชุดพื้นฐาน (Portkey_Dormitory) · ปี 1-7 / จบแล้ว = ชุดประจำปี (Portkey_Clothes)
// ---------------------------------------------------------------------
const FT = { year: 0, house: "", g: "M" };
const FIT_YEARS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const FIT_HOUSES = [["", "ทุกบ้าน"], ["Gryffindor", "กริฟฟินดอร์"], ["Slytherin", "สลิธีริน"], ["Ravenclaw", "เรเวนคลอ"], ["Hufflepuff", "ฮัฟเฟิลพัฟ"]];
const fitTabs = (list, cur, key) => `<div class="tabs pl-wrap">${list.map(([v, l, off]) => `<button class="${String(v) === String(cur) ? "on" : ""}" data-fit="${key}" data-v="${esc(v)}" ${off ? "disabled" : ""}>${esc(l)}</button>`).join("")}</div>`;
const fitPart = () => SX.fit[SX.fit.part];
/** ส่วนนี้ใช้ได้ไหม: null = ยังโหลดไม่เสร็จ */
const fitOk = (k) => { const ext = k === "dorm" ? "dorm" : "clothes", p = SX.fit[k]; if (!S.exts[ext] || S.extData[ext] === null) return false; return p && p.ready() ? p.ok() : null; };
EXT.fit = {
  also: ["dorm", "clothes"], strict: true,
  render() {
    if (FT.year === 0 && fitOk("dorm") === false && fitOk("clothes")) FT.year = 1;
    const base = FT.year === 0;
    SX.fit.part = base ? "dorm" : "clothes";
    const p = fitPart(), ok = fitOk(SX.fit.part), n = (y) => (y && SX.fit.clothes && SX.fit.clothes.ready() ? SX.fit.clothes.count(y) : 0);
    if (base && FT.g === "") FT.g = p && p.ready() ? p.myG() : "M";
    if (base ? !["", "None"].includes(FT.house) : FT.house === "None") FT.house = "";
    const top = fitTabs(FIT_YEARS.map((y) => [y, (y === 0 ? "ทุกปี (พื้นฐาน)" : y === 8 ? "จบแล้ว" : `ปี ${y}`) + (n(y) ? ` (${n(y)})` : ""), fitOk(y ? "clothes" : "dorm") === false]), FT.year, "year")
      + fitTabs(base ? [["", "ทุกบ้าน"], ["None", "ไม่มีบ้าน"]] : FIT_HOUSES, FT.house, "house")
      + fitTabs(base ? [["M", "👦 ชาย"], ["F", "👧 หญิง"]] : [["", "ชายและหญิง"], ["M", "👦 เฉพาะชาย"], ["F", "👧 เฉพาะหญิง"]], FT.g, "g");
    const tip = `<div class="sec">ช่องที่ชุดของปีไม่ได้ตั้ง จะใช้ชุดพื้นฐานให้เอง · ชุดที่วางขายอยู่ที่หน้า ร้านชุด</div>`;
    const body = ok === null ? `<div class="empty">กำลังโหลด…</div>` : !ok ? `<div class="empty">คุณไม่มีสิทธิ์ตั้งชุดส่วนนี้ หรือระบบยังไม่เปิด</div>` : base ? p.render(FT.house === "None" ? "None" : "School", FT.g) : p.render(FT.year, FT.house, FT.g);
    return tip + top + body;
  },
  click(e) {
    const b = e.target.closest("[data-fit]");
    if (b) {
      if (b.disabled) return true;
      const k = b.dataset.fit, v = b.dataset.v;
      if (k === "year") { const was = FT.year; FT.year = Number(v); if (!!was !== !!FT.year) FT.g = FT.year ? "" : "M"; } else FT[k] = v;
      renderAll(); return true;
    }
    const p = fitPart(); return !!(p && p.ready() && p.click(e));
  },
  input(e) { const p = fitPart(); return !!(p && p.ready() && p.input(e)); },
};

// ---------------------------------------------------------------------
// ปุ่ม / ช่องพิมพ์ ของหน้าด้านบน
// ---------------------------------------------------------------------
let actTimer = 0;
const giveMax = () => (GP.tab === "scroll" ? 10 : 999);
const MD_CLICK = {
  gtab(v) { GP.tab = v; GP.asked = 0; GP.n = Math.min(GP.n, giveMax()); renderAll(); },
  sign(v) { GP.sign = v; renderAll(); }, cat(v) { GP.cat = v; renderAll(); }, sk(v) { GP.sk = v; renderAll(); },
  n(v) { GP.n = Math.max(1, Math.min(giveMax(), GP.n + Number(v))); renderAll(); },
  item(v) { emit("giveItem", { targetId: GP.who, itemId: v, qty: GP.n * Number(GP.sign) }); },
  money(v) {
    const el = $(`gp-m-${v}`), n = Math.trunc(Number(String(el.value).replace(/[, ]/g, "")));
    if (!(n >= 1 && n <= 1e9)) { el.classList.add("bad"); return el.focus(); }
    el.classList.remove("bad"); emit("giveMoney", { targetId: GP.who, cur: v, amount: n * Number(GP.sign) }); el.value = "";
  },
  scroll(v) { SX.act("skills", "scroll", { sid: GP.who, kind: GP.sk, key: v, count: GP.n }); },
  skin() { SX.act("wand", "giveSkin", { sid: GP.who, style: $("gp-style").value, handle: $("gp-handle").value }); },
  card() { SX.act("studenid", "give", { sid: GP.who }); },
  cardAll() { askText("แจกบัตร", "แจกบัตรให้ทุกคนที่ออนไลน์ มีบ้าน แต่ยังไม่เคยได้บัตร?", null, () => SX.act("studenid", "giveAll", {}), { ok: "แจกบัตร" }); },
  bag() { SX.act("bag", "viewBag", { sid: GP.who }); },
  tab(v) { MD.tab = v; renderAll(); }, hist(v) { emit("hist", { acc: v }); },
  banLeft(v) { const l = ((S.mods || {}).left || []).find((x) => x.acc === v); if (l) banSheet({ name: l.name, sub: l.sub, acc: l.acc, warns: l.warns }); },
  acat(v) { MD.cat = v; AC.rows = null; renderAll(); actAsk(); }, sys() { MD.sys = !MD.sys; AC.rows = null; renderAll(); actAsk(); }, more() { AC.busy = 0; actMore(); },
};
$("content").addEventListener("click", (e) => {
  const b = e.target.closest("[data-md]"); if (!b || b.disabled) return;
  const f = MD_CLICK[b.dataset.md]; if (f) f(b.dataset.v);
});
$("content").addEventListener("input", (e) => {
  const id = e.target.id;
  if (id === "md-pq") { MD.pq = e.target.value; filterPlayers(); }
  if (id === "gp-q") { GP.q = e.target.value; $("gp-items").innerHTML = giveItems(); }
  if (id === "gp-n") { const n = Math.trunc(Number(e.target.value)); if (n >= 1) { GP.n = Math.min(giveMax(), n); if ($("gp-nn")) $("gp-nn").textContent = GP.n; } }
  if (id === "md-aq") { MD.aq = e.target.value; clearTimeout(actTimer); actTimer = setTimeout(() => actAsk(), 300); }
});
$("content").addEventListener("change", (e) => {
  const id = e.target.id;
  if (id === "gp-who") { GP.who = e.target.value; renderAll(); }
  if (id === "gp-n") e.target.value = GP.n; // ไม่วาดใหม่ทั้งหน้า ไม่งั้นพิมพ์จำนวนแล้วกดรูปไอเทมต่อทันทีจะไม่ติด
  if (id === "gp-style") GP.style = e.target.value;
  if (id === "gp-handle") GP.handle = e.target.value;
});

renderAll();
if (typeof callEvent === "function") callEvent("ui:ready", null);
