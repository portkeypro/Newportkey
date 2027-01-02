// =====================================================================
// Portkey_Bag v2.37.0: หน้า "แจกของ" ในเมนู ADMIN (แพ็กเกจ · แจกทั้งเซิร์ฟ · โค้ด) ทำงานจริงที่ server/gifts.js
// ให้ไอเท็ม / เงินทีละคน อยู่ที่หน้า ผู้เล่น
// =====================================================================
(() => {
  const SX = window.SX; if (!SX) return;
  const { esc } = SX, ID = "give", DAY = 864e5, TH = 7 * 36e5;
  const $ = (id) => document.getElementById(id);
  // หน้าต่างเลือกของใช้ตัวเดียวกับหน้าไอเท็ม (โหลดเองถ้าหน้านั้นยังไม่ถูกโหลด)
  if (!window.PKItemPick) {
    const v = ((document.currentScript || {}).src || "").split("?")[1] || "", base = "/Portkey_Bag/ui/newplayer.";
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = `${base}css?${v}`; document.head.appendChild(l);
    const s = document.createElement("script"); s.src = `${base}js?${v}`; document.head.appendChild(s);
  }
  let tab = "packs", q = "";
  const all = { kind: "item", itemId: "", pack: "", n: 1, who: "online", days: 7 };
  let W = null;   // หน้าต่างที่เปิดอยู่: { k: "pack" | "send" | "code", ...ค่าที่กรอก }
  const data = () => SX.S.extData[ID] || null, act = (t, d) => SX.act(ID, t, d);
  const num = (n) => Number(n || 0).toLocaleString("en-US"), two = (n) => String(n).padStart(2, "0");
  const url = (p) => (/^(https?:|fw:|\/|data:)/.test(p) ? p : `/Portkey_Bag/ui/${p}`);
  const pic = (x) => `<span class="baggv-pic">${x && x.image ? `<img src="${esc(url(x.image))}" alt="" loading="lazy" data-baggv-fb="${esc(x.icon || "📦")}">` : esc((x && x.icon) || "📦")}</span>`;
  document.addEventListener("error", (e) => { const i = e.target; if (i && i.dataset && i.dataset.baggvFb !== undefined) i.replaceWith(document.createTextNode(i.dataset.baggvFb)); }, true);
  // เวลาไทยเสมอ ไม่ขึ้นกับเครื่องแอดมิน
  const MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const parts = (t) => { const d = new Date(t + TH); return { d: `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`, h: `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`, s: `${d.getUTCDate()} ${MON[d.getUTCMonth()]}` }; };
  const say = (t) => { const p = parts(t); return `${p.s} ${p.h}`; };
  function parse(d, h) {
    const a = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(d).trim()), b = /^(\d{1,2})[:.](\d{2})$/.exec(String(h).trim()); if (!a || !b || b[1] > 23 || b[2] > 59) return 0;
    const y = a[3] > 2400 ? a[3] - 543 : Number(a[3]), t = Date.UTC(y, a[2] - 1, a[1], b[1], b[2]), c = new Date(t);
    return c.getUTCDate() === Number(a[1]) && c.getUTCMonth() === a[2] - 1 ? t - TH : 0;
  }
  const seg = (key, cur, list) => `<span class="baggv-seg">${list.map(([v, l]) => `<button type="button" class="${String(v) === String(cur) ? "on" : ""}" data-baggv="${key}:${esc(v)}">${l}</button>`).join("")}</span>`;
  const btn = (k, l, c = "") => `<button type="button" class="baggv-b ${c}" data-baggv="${k}">${l}</button>`;
  const cashOf = (d, p) => [p.money ? `<span class="baggv-tag">💰 ${num(p.money)}</span>` : "", p.galleon ? `<span class="baggv-tag">🪙 ${num(p.galleon)}</span>` : ""].join("");
  const inside = (d, p) => p.items.map((x) => { const it = d.catalog[x.itemId]; return `<span class="baggv-tag" title="${esc(it ? it.label : x.itemId)}">${it ? pic(it) : "❔"} ×${num(x.n)}</span>`; }).join("") + cashOf(d, p);
  const packSel = (d, cur) => `<select class="in" data-keep="no" data-baggv-f="pack"><option value="">เลือกแพ็กเกจ</option>${d.packs.map((p) => `<option value="${esc(p.id)}"${String(p.id) === String(cur) ? " selected" : ""}>${esc(p.icon)} ${esc(p.name)}</option>`).join("")}</select>`;
  const pick = (d, used, fn) => { if (!window.PKItemPick) return SX.toast("กำลังโหลด ลองกดอีกครั้ง", false); window.PKItemPick.open({ catalog: d.catalog, categories: d.categories, current: "", used, onPick: fn }); };

  // ---------------- หน้า ----------------
  const match = (...t) => { const s = q.trim().toLowerCase(); return !s || t.join(" ").toLowerCase().includes(s); };
  const packRows = (d) => d.packs.filter((p) => match(p.name)).map((p) => `<div class="baggv-row"><span class="baggv-ic">${esc(p.icon)}</span><div class="baggv-mid"><b>${esc(p.name)}</b><div class="baggv-tags">${inside(d, p)}</div></div>
      <span class="mu">${p.sent ? `ส่งไปแล้ว ${num(p.sent)} กล่อง` : "ยังไม่เคยส่ง"}</span>${btn(`edit:${p.id}`, "แก้")}${btn(`send:${p.id}`, "แจก", "go")}</div>`).join("")
    || `<div class="empty">${q ? "ไม่พบแพ็กเกจ" : "ยังไม่มีแพ็กเกจ · กด ➕ สร้างแพ็กเกจ"}</div>`;
  const STATE = { wait: "รอเวลา", on: "ใช้ได้", over: "หมดอายุ", full: "ครบแล้ว" };
  const codeRows = (d) => d.codes.filter((c) => match(c.code, c.name)).map((c) => `<div class="baggv-row"><div class="baggv-mid"><b class="baggv-code">${esc(c.code)}</b><span class="mu">${esc(c.name)} · ${c.once ? "1 ครั้งต่อตัวละคร" : "ใช้ซ้ำได้"}${c.from || c.to ? ` · ${c.from ? say(c.from) : "ตอนนี้"} ถึง ${c.to ? say(c.to) : "ไม่มีกำหนด"}` : ""}</span></div>
      <span class="mu">ใช้แล้ว ${num(c.used)}${c.limit ? ` / ${num(c.limit)}` : ""}</span><em class="baggv-st ${c.state}">${STATE[c.state]}</em>${btn(`cedit:${c.id}`, "แก้")}</div>`).join("")
    || `<div class="empty">${q ? "ไม่พบโค้ด" : "ยังไม่มีโค้ด · กด ➕ สร้างโค้ด"}</div>`;
  const body = (d) => (tab === "packs" ? packRows(d) : codeRows(d));
  function allBody(d) {
    const it = d.catalog[all.itemId], on = (SX.S.players || []).length;
    const what = all.kind === "pack" ? packSel(d, all.pack) : `<button type="button" class="baggv-b baggv-what" data-baggv="aitem">${it ? `${pic(it)} ${esc(it.label)}` : "เลือกไอเท็ม"} ▾</button>`;
    return `<div class="baggv-card"><div class="baggv-f"><small>แจกอะไร</small><div>${seg("akind", all.kind, [["item", "ไอเท็ม"], ["pack", "แพ็กเกจ"]])}${what}<span class="mu">จำนวน</span><input class="in baggv-n" data-keep="no" data-baggv-f="n" inputmode="numeric" value="${esc(all.n)}"></div></div>
        <div class="baggv-f"><small>ใครได้</small><div>${seg("awho", all.who, [["online", `คนที่ออนไลน์ตอนนี้ (${on})`], ["all", "ทุกคนที่เข้าเกม"]])}${all.who === "all" ? `<span class="mu">ภายใน</span><input class="in baggv-n" data-keep="no" data-baggv-f="days" inputmode="numeric" value="${esc(all.days)}"><span class="mu">วัน</span>` : ""}</div></div>
        <div class="baggv-end"><span class="mu">ได้คนละ 1 ครั้งต่อบัญชี · กระเป๋าเต็มจะได้ทีหลังเมื่อมีที่ว่าง</span>${btn("asend", "🌍 แจกทั้งเซิร์ฟ", "go")}</div></div>
      <div class="sec">แจกล่าสุด</div>${d.drops.map((x) => `<div class="baggv-row s">${pic(x)}<div class="baggv-mid"><b>${esc(x.label)} ×${num(x.n)}</b><span class="mu">${say(x.at)} · โดย ${esc(x.by)}${x.all ? ` · ทุกคนที่เข้าเกมถึง ${say(x.until)}` : ""}</span></div>
        <span class="mu">ได้แล้ว ${num(x.got)}${x.all ? "" : ` / ${num(x.want)}`} คน</span>${x.done ? `<em class="baggv-st over">จบแล้ว</em>` : btn(`stop:${x.id}`, "หยุดแจก", "bad")}</div>`).join("") || `<div class="empty">ยังไม่เคยแจก</div>`}`;
  }

  // ---------------- หน้าต่าง ----------------
  const fld = (l, h) => `<div class="baggv-f"><small>${l}</small><div>${h}</div></div>`;
  const head = (t) => `<h4 class="baggv-h">${t}<button type="button" class="btn sm" data-cancel aria-label="ปิด">✕</button></h4>`;
  const bad = (sel) => { const el = $("sheet-box").querySelector(sel); if (el) { el.classList.add("bad"); if (el.focus) el.focus(); } return false; };
  const int = (v) => Math.trunc(Number(String(v).replace(/[, ]/g, "")));
  const V = {
    pack(d) {
      return head(`📦 ${W.id ? "แก้แพ็กเกจ" : "สร้างแพ็กเกจ"}`)
        + fld("ชื่อ", `<input class="in" data-keep="no" data-baggv-f="name" maxlength="30" placeholder="เช่น ของขวัญปีใหม่" value="${esc(W.name)}">`)
        + fld("รูปกล่อง", `<span class="baggv-ics">${d.icons.map((i) => `<button type="button" class="${i === W.icon ? "on" : ""}" data-baggv="icon:${i}">${i}</button>`).join("")}</span>`)
        + fld("ของข้างใน", `<div class="baggv-its">${W.items.map((x, i) => { const it = d.catalog[x.itemId] || { label: `${x.itemId} (ไม่มีแล้ว)`, icon: "❔" }; return `<div>${pic(it)}<span>${esc(it.label)}</span><input class="in baggv-n" data-keep="no" data-baggv-f="it${i}" inputmode="numeric" value="${esc(x.n)}" title="ไม่เกิน ${num(it.maxStack || 1)}"><button type="button" class="baggv-x" data-baggv="rm:${i}" aria-label="เอาออก">✕</button></div>`; }).join("")}${W.items.length < d.maxIn ? btn("add", "➕ เพิ่มไอเท็ม") : ""}</div>`)
        + (d.money ? fld("เงิน", `<input class="in baggv-m" data-keep="no" data-baggv-f="money" inputmode="numeric" value="${esc(W.money)}"><span class="mu">${esc(d.currency)}</span><input class="in baggv-m" data-keep="no" data-baggv-f="galleon" inputmode="numeric" value="${esc(W.galleon)}"><span class="mu">${esc(d.galleonName)}</span>`) : "")
        + `<div class="baggv-end"><span class="mu">${W.id ? "กล่องที่ยังไม่เปิดจะได้ของตามที่แก้ด้วย" : "ผู้เล่นกดเปิดกล่องเองในกระเป๋า"}</span>${W.id ? `<button type="button" class="baggv-b bad" data-pick="del">ลบ</button>` : ""}<button type="button" class="baggv-b go" data-ok>${W.id ? "บันทึก" : "สร้าง"}</button></div>`;
    },
    send(d) {
      const p = d.packs.find((x) => String(x.id) === W.id) || { name: "", icon: "" }, s = W.q.trim().toLowerCase(), l = SX.S.players.filter((x) => !s || `${x.id} ${x.nickname} ${x.sub || ""}`.toLowerCase().includes(s));
      return head(`${esc(p.icon)} แจก ${esc(p.name)}`) + `<input class="in baggv-q" data-keep="no" data-baggv-f="q" autocomplete="off" placeholder="🔍 ค้นหาผู้เล่นที่ออนไลน์" value="${esc(W.q)}">
        <div class="baggv-who">${l.map((x) => { const id = String(x.id), on = W.sids.includes(id), no = !may(x); return `<button type="button" class="${on ? "on" : ""}" data-baggv="who:${esc(id)}"${no ? " disabled" : ""}><i>${on ? "✓" : ""}</i><span>[${esc(id)}] ${esc(x.nickname)}</span>${no ? `<small>ยศเท่าหรือสูงกว่า</small>` : ""}</button>`; }).join("") || `<div class="empty">ไม่พบผู้เล่น</div>`}</div>
        <div class="baggv-end"><span class="mu">เลือกแล้ว ${W.sids.length} คน · คนละ 1 กล่อง</span><button type="button" class="baggv-b go" data-ok${W.sids.length ? "" : " disabled"}>แจก</button></div>`;
    },
    code(d) {
      const f = W.fromOn ? parse(W.fd, W.fh) : 0, t = W.toOn ? parse(W.td, W.th) : 0;
      const time = (k, on, a, b) => (on ? `<input class="in baggv-d" data-keep="no" data-baggv-f="${k}d" placeholder="วว/ดด/ปปปป" value="${esc(a)}"><input class="in baggv-t" data-keep="no" data-baggv-f="${k}h" placeholder="00:00" value="${esc(b)}">` : "");
      return head(`🎟️ ${W.id ? "แก้โค้ด" : "สร้างโค้ด"}`)
        + fld("โค้ด", `<input class="in baggv-code" data-keep="no" data-baggv-f="code" maxlength="20" autocomplete="off" placeholder="A-Z 0-9" value="${esc(W.code)}">${btn("rnd", "🎲 สุ่มให้")}`)
        + fld("ได้อะไร", packSel(d, W.pack))
        + fld("จำนวนสิทธิ์", `${seg("lim", W.limOn ? 1 : 0, [[0, "ไม่จำกัด"], [1, "จำกัด"]])}${W.limOn ? `<input class="in baggv-m" data-keep="no" data-baggv-f="limit" inputmode="numeric" value="${esc(W.limit)}"><span class="mu">ครั้งรวมทั้งเซิร์ฟ</span>` : ""}`)
        + fld("คนหนึ่งใช้ได้", seg("once", W.once ? 1 : 0, [[1, "1 ครั้งต่อตัวละคร"], [0, "ใช้ซ้ำได้"]]))
        + fld("ใช้ได้ตั้งแต่", seg("from", W.fromOn ? 1 : 0, [[0, "ทันที"], [1, "ตั้งเวลา"]]) + time("f", W.fromOn, W.fd, W.fh))
        + fld("ถึง", seg("to", W.toOn ? 1 : 0, [[0, "ไม่มีกำหนด"], [1, "ตั้งเวลา"]]) + time("t", W.toOn, W.td, W.th))
        + `<div class="baggv-end"><span class="mu" id="baggv-sum">${codeSum(f, t)}</span>${W.id ? `<button type="button" class="baggv-b bad" data-pick="del">ลบ</button>` : ""}<button type="button" class="baggv-b go" data-ok>${W.id ? "บันทึก" : "สร้างโค้ด"}</button></div>`;
    },
  };
  const codeSum = (f, t) => (W.fromOn && !f ? "เวลาเริ่มไม่ถูกต้อง" : W.toOn && !t ? "เวลาสิ้นสุดไม่ถูกต้อง" : `ใช้ได้ ${f ? say(f) : "ทันที"} ถึง ${t ? say(t) : "ไม่มีกำหนด"} · เวลาไทย`);
  const may = (x) => String(x.id) === String(SX.S.me.id) || (SX.S.head ? x.lv > 0 : SX.S.lv < (x.lv == null ? 99 : x.lv));
  const DONE = {
    pack(v) {
      if (v === "del") { ask(`ลบแพ็กเกจ ${W.name}?`, "กล่องที่ผู้เล่นถืออยู่ยังเปิดได้ตามเดิม", "ลบ", ((id) => () => act("packDel", { id }))(W.id)); return true; }
      const d = data(); if (!W.name.trim()) return bad('[data-baggv-f="name"]');
      for (let i = 0; i < W.items.length; i++) { const n = int(W.items[i].n), m = (d.catalog[W.items[i].itemId] || {}).maxStack || 1; if (!(n >= 1 && n <= m)) { SX.toast(`จำนวนต้องอยู่ระหว่าง 1 ถึง ${num(m)}`, false); return bad(`[data-baggv-f="it${i}"]`); } }
      const money = int(W.money || 0), galleon = int(W.galleon || 0); if (!(money >= 0)) return bad('[data-baggv-f="money"]'); if (!(galleon >= 0)) return bad('[data-baggv-f="galleon"]');
      if (!W.items.length && !money && !galleon) { SX.toast("ใส่ของหรือเงินอย่างน้อย 1 อย่าง", false); return false; }
      act("packSave", { id: W.id, name: W.name, icon: W.icon, items: W.items.map((x) => ({ itemId: x.itemId, n: int(x.n) })), money, galleon }); return true;
    },
    send() { if (!W.sids.length) return false; act("packSend", { id: W.id, sids: W.sids }); return true; },
    code(v) {
      if (v === "del") { ask(`ลบโค้ด ${W.code}?`, "คนที่ใช้ไปแล้วยังมีของอยู่ แต่จะไม่มีใครใช้โค้ดนี้ได้อีก", "ลบ", ((id) => () => act("codeDel", { id }))(W.id)); return true; }
      const code = W.code.trim().toUpperCase(); if (!/^[A-Z0-9]{4,20}$/.test(code)) { SX.toast("โค้ดใช้ A-Z และ 0-9 ยาว 4-20 ตัว", false); return bad('[data-baggv-f="code"]'); }
      if (data().codes.some((c) => c.code === code && String(c.id) !== W.id)) { SX.toast("มีโค้ดนี้อยู่แล้ว", false); return bad('[data-baggv-f="code"]'); }
      if (!W.pack) { SX.toast("เลือกแพ็กเกจก่อน", false); return false; }
      const limit = W.limOn ? int(W.limit) : 0; if (W.limOn && !(limit >= 1)) return bad('[data-baggv-f="limit"]');
      const from = W.fromOn ? parse(W.fd, W.fh) : 0, to = W.toOn ? parse(W.td, W.th) : 0;
      if (W.fromOn && !from) return bad('[data-baggv-f="fd"]'); if (W.toOn && !to) return bad('[data-baggv-f="td"]');
      if (to && to <= (from || Date.now())) { SX.toast("เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม", false); return bad('[data-baggv-f="td"]'); }
      act("codeSave", { id: W.id, code, pack: W.pack, limit, once: W.once, from, to }); return true;
    },
  };
  function open(w) { W = w; SX.openSheet(V[W.k](data()), (v) => { const k = W && W.k; return k ? DONE[k](v) : true; }); $("sheet-box").classList.add("baggv-w"); }
  function redraw() { const b = $("sheet-box"), l = b.querySelector(".baggv-who"), y = l ? l.scrollTop : 0; b.innerHTML = V[W.k](data()); const m = b.querySelector(".baggv-who"); if (m) m.scrollTop = y; }
  function ask(title, text, ok, fn) { setTimeout(() => { SX.openSheet(`<h4>${esc(title)}</h4><p>${esc(text)}</p><div class="baggv-end"><button type="button" class="baggv-b" data-cancel>ยกเลิก</button><button type="button" class="baggv-b ${ok === "ลบ" ? "bad" : "go"}" data-ok>${esc(ok)}</button></div>`, (v) => { if (v === null) fn(); return true; }); }, 0); }

  // ปุ่ม / ช่องในหน้าต่าง (อยู่นอก #content เลยฟังเอง)
  const isUp = () => W && !$("sheet").classList.contains("hidden") && $("sheet-box").classList.contains("baggv-w");
  $("sheet").addEventListener("click", (e) => {
    const b = e.target.closest("[data-baggv]"); if (!b || b.disabled || !isUp()) return;
    const k = b.dataset.baggv.split(":")[0], v = b.dataset.baggv.slice(k.length + 1), d = data();
    if (k === "add") return pick(d, W.items.map((x) => x.itemId), (id) => { W.items.push({ itemId: id, n: 1 }); redraw(); });
    if (k === "icon") W.icon = v;
    if (k === "rm") W.items.splice(Number(v), 1);
    if (k === "who") W.sids = W.sids.includes(v) ? W.sids.filter((x) => x !== v) : W.sids.concat(v);
    if (k === "rnd") { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; W.code = Array.from(crypto.getRandomValues(new Uint32Array(10)), (x) => A[x % A.length]).join(""); }
    if (k === "lim") W.limOn = v === "1"; if (k === "once") W.once = v === "1"; if (k === "from") W.fromOn = v === "1"; if (k === "to") W.toOn = v === "1";
    redraw();
  });
  const typed = (e) => {
    const f = e.target.dataset && e.target.dataset.baggvF; if (!f || !isUp()) return; const v = e.target.value; e.target.classList.remove("bad");
    if (/^it\d+$/.test(f)) { const x = W.items[Number(f.slice(2))]; if (x) x.n = v; return; }
    W[f] = v;
    if (f === "q") { const at = e.target.selectionStart; redraw(); const i = $("sheet-box").querySelector('[data-baggv-f="q"]'); i.focus(); i.setSelectionRange(at, at); }
    if (/^[ft][dh]$/.test(f)) $("baggv-sum").textContent = codeSum(W.fromOn ? parse(W.fd, W.fh) : 0, W.toOn ? parse(W.td, W.th) : 0);
  };
  $("sheet").addEventListener("input", typed); $("sheet").addEventListener("change", (e) => { if (e.target.tagName === "SELECT") typed(e); });

  function codeForm(c) {
    const now = Date.now(), a = parts((c && c.from) || now), b = parts((c && c.to) || now + 7 * DAY);
    open({ k: "code", id: c ? String(c.id) : "", code: c ? c.code : "", pack: c ? String(c.pack) : "", limOn: !!(c && c.limit), limit: (c && c.limit) || 100, once: c ? c.once : true, fromOn: !!(c && c.from), fd: a.d, fh: c && c.from ? a.h : "00:00", toOn: !!(c && c.to), td: b.d, th: c && c.to ? b.h : "23:59" });
  }
  SX.registerPage(ID, {
    data: () => true,
    render() {
      const d = data(); if (!d) return `<div class="empty">กำลังโหลด…</div>`;
      const t = (v, l) => `<button class="${tab === v ? "on" : ""}" data-baggv="tab:${v}">${l}</button>`;
      return `<div class="tabs">${t("packs", "📦 แพ็กเกจ")}${t("all", "🌍 แจกทั้งเซิร์ฟ")}${t("codes", "🎟️ โค้ด")}</div>${tab === "all" ? allBody(d) : `<div class="baggv-bar"><input id="baggv-q" class="in" data-keep="no" autocomplete="off" placeholder="🔍 ${tab === "packs" ? "ค้นหาแพ็กเกจ" : "ค้นหาโค้ด"}" value="${esc(q)}">${tab === "packs" ? btn("new", "➕ สร้างแพ็กเกจ", "pri") : btn("cnew", "➕ สร้างโค้ด", "pri")}</div>
        ${tab === "codes" ? `<div class="sec">ผู้เล่นพิมพ์ในแชท เช่น /code NEWYEAR2027</div>` : ""}<div id="baggv-body">${body(d)}</div>`}`;
    },
    click(e) {
      const b = e.target.closest("[data-baggv]"), d = data(); if (!b || !d) return false;
      const k = b.dataset.baggv.split(":")[0], v = b.dataset.baggv.slice(k.length + 1), p = d.packs.find((x) => String(x.id) === v), copy = () => ({ items: p.items.map((x) => ({ ...x })), money: p.money, galleon: p.galleon });
      if (k === "tab") { tab = v; q = ""; SX.renderAll(); }
      if (k === "new") open({ k: "pack", id: "", name: "", icon: d.icons[0], items: [], money: 0, galleon: 0 });
      if (k === "edit" && p) open({ k: "pack", id: v, name: p.name, icon: p.icon, ...copy() });
      if (k === "send" && p) open({ k: "send", id: v, q: "", sids: [] });
      if (k === "cnew") { if (!d.packs.length) { SX.toast("สร้างแพ็กเกจก่อน แล้วค่อยทำโค้ด", false); return true; } codeForm(null); }
      if (k === "cedit") codeForm(d.codes.find((c) => String(c.id) === v));
      if (k === "akind") { all.kind = v; SX.renderAll(); }
      if (k === "awho") { all.who = v; SX.renderAll(); }
      if (k === "aitem") pick(d, [], (id) => { all.itemId = id; SX.renderAll(); });
      if (k === "stop") ask("หยุดแจก?", "คนที่ได้ไปแล้วยังมีของอยู่ คนที่ยังไม่ได้จะไม่ได้", "หยุดแจก", () => act("dropStop", { id: v }));
      if (k === "asend") {
        const pk = all.kind === "pack", x = pk ? d.packs.find((y) => String(y.id) === String(all.pack)) : d.catalog[all.itemId]; if (!x) { SX.toast("เลือกของที่จะแจกก่อน", false); return true; }
        const n = int(all.n), m = pk ? 99 : x.maxStack, days = int(all.days); if (!(n >= 1 && n <= m)) { SX.toast(`จำนวนต้องอยู่ระหว่าง 1 ถึง ${num(m)}`, false); return true; }
        if (all.who === "all" && !(days >= 1 && days <= 30)) { SX.toast("จำนวนวันต้องอยู่ระหว่าง 1 ถึง 30", false); return true; }
        ask(`แจก ${pk ? x.name : x.label} ×${num(n)}?`, all.who === "all" ? `ทุกคนที่เข้าเกมภายใน ${days} วัน ได้คนละครั้ง` : `คนที่ออนไลน์ตอนนี้ ${SX.S.players.length} คน`, "แจก", () => act("allSend", { [pk ? "pack" : "itemId"]: pk ? all.pack : all.itemId, n, who: all.who, days }));
      }
      return true;
    },
    input(e) {
      if (e.target.id === "baggv-q") { q = e.target.value; const d = data(), el = $("baggv-body"); if (d && el) el.innerHTML = body(d); return true; }
      const f = e.target.dataset && e.target.dataset.baggvF; if (!f) return false; all[f] = e.target.value; return true;
    },
    change(e) { const f = e.target.dataset && e.target.dataset.baggvF; if (!f) return false; all[f] = e.target.value; return true; },
  });
})();
