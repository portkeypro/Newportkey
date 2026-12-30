// =====================================================================
// Portkey_Clothes v1.5.0: หน้า "👗 ร้านชุด" ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 👗 ชุดที่ขาย (เลือกชุดจากรายการของเกมแบบเมนูชุดประจำบ้าน · ลองใส่ก่อน · ใส่ราคา · วางขาย)
//       🎓 ชุดประจำปี (ชุดของปี 1-7 / จบแล้ว แยกบ้านได้ · เข้าตู้ให้เอง · เลื่อนชั้นแล้วเปลี่ยนให้)
//       🧹 ชุดการบิน (แยกชาย/หญิง · ใส่จากไอเท็มในกระเป๋า)
//       📍 ตู้ / ร้านตัดผม (วางจุดตรงที่ยืน · จัดที่นั่ง) · ⚙️ ตั้งค่า
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "clothes";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d || {});
  let X = null, tab = "shop", shopId = "", find = "", dock = false, draft = null;
  let yYear = 1, yHouse = "", yG = "", yPick = null;   // แท็บชุดประจำปี: ปี / บ้าน ("" = ทุกบ้าน) ที่กำลังแก้ · ช่องที่กำลังเลือก
  // หน้าต่างหดชิดขวา: เลือกชุดแล้วเห็นตัวละครที่ใส่ชุดนั้นไปด้วย
  const st = document.createElement("style");
  st.textContent = `body.pkc-dock .app{position:fixed!important;left:auto!important;right:16px!important;top:50%!important;transform:translateY(-50%)!important;width:430px!important;max-width:40vw!important;height:auto!important;max-height:86vh!important;grid-template-columns:1fr!important}
body.pkc-dock .app .side{display:none!important}
body.pkc-dock .app .main{max-height:calc(86vh - 20px)}`;
  document.head.appendChild(st);
  const P = () => !!(X && X.perms && X.perms.manage);
  const fmt = (n) => Number(n || 0).toLocaleString("en-US");
  // v1.5.0 ของตกแต่งจากม็อด (หูแมว ปีก หน้ากาก): ไม่อยู่ในรายชื่อชุดของเกม เซิร์ฟส่งรายการมาให้เอง
  const charm = (id) => ((X && X.charms) || []).find((c) => c.id === id) || null;
  const pretty = (id) => (charm(id) || {}).name || String(id || "").replace(/_/g, " ");
  const slotOf = (id) => { const c = charm(id); if (c) return c.slot; const p = String(id || "").split("_")[0].toLowerCase(); const s = ((X && X.slots) || []).find((x) => x.id.toLowerCase() === p); return s ? s.id : "Outfit"; };
  const slotInfo = (id) => [...((X && X.slots) || []), ...((X && X.charmSlots) || [])].find((s) => s.id === id) || { id, th: id, icon: "👕" };
  const yearTh = (y) => (Number(y) === 8 ? "จบแล้ว" : `ปี ${y}`);
  const houseTh = (h) => (((X && X.houses) || []).find((x) => x[0] === h) || [h, h])[1];
  function caretEnd(elId, pos) { const el = document.getElementById(elId); if (el) { try { const n = pos == null ? el.value.length : Math.min(pos, el.value.length); el.focus(); el.setSelectionRange(n, n); } catch { /* ไม่เป็นไร */ } } }

  // ---------------- รูปชุด: ลิงก์ที่แอดมินวาง -> เว็บ cdn.tools.deniz.cyou (ตามเพศ/บ้าน) -> ไอคอนช่อง ----------------
  const WEB = "https://cdn.tools.deniz.cyou/icons/items/gear/UI_T_GA_";
  function picChain(id, manual) {
    const out = [];
    if (manual) out.push(manual);
    const m = /^(outfit|back|head|neck|hand|face)_(\d{3})/i.exec(String(id || ""));
    if (m) {
      const key = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + "_" + m[2];
      const who = (X && X.who) || {}, g = who.g === "F" ? "F" : "M", o = g === "M" ? "F" : "M", h = who.house || "";
      for (const n of [h && `${key}_${g}_${h}`, `${key}_${g}`, h && `${key}_${o}_${h}`, `${key}_${o}`, h && `${key}_${h}`, key].filter(Boolean)) out.push(WEB + n + ".webp");
    }
    return out;
  }
  function pic(id, manual) {
    const chain = picChain(id, manual), icon = slotInfo(slotOf(id)).icon;
    if (!chain.length) return `<span class="ic">${esc(icon)}</span>`;
    return `<span class="ic pkc-pic"><img src="${esc(chain[0])}" data-pkc-chain="${esc(JSON.stringify(chain))}" data-i="0" data-fb="${esc(icon)}" alt=""></span>`;
  }
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.dataset || !img.dataset.pkcChain) return;
    let chain = [];
    try { chain = JSON.parse(img.dataset.pkcChain); } catch { chain = []; }
    const i = Number(img.dataset.i || 0) + 1;
    if (i < chain.length) { img.dataset.i = String(i); img.src = chain[i]; return; }
    const sp = img.parentElement; if (sp) { sp.classList.remove("pkc-pic"); sp.textContent = img.dataset.fb || "👕"; }
  }, true);

  // ---------------- ลองใส่ / หดหน้าต่างไปขวา ----------------
  function setDock(on) {
    on = !!on;
    if (on === dock) return;
    dock = on;
    document.body.classList.toggle("pkc-dock", dock);
    act("fitView", { on: dock });   // ขยายกลับ = เซิร์ฟคืนชุดเดิมให้
  }
  // v1.6.0 ชุดประจำปีย้ายไปหน้า 🎓 ชุดนักเรียน (sixski-admin 1.14.0+) หน้านั้นเรียกส่วนนี้ไปวาด · เมนูรุ่นเก่ายังเป็นแท็บในหน้านี้
  const FIT = SX.fit || null;
  const fitOpen = () => SX.S.page === "fit" && !!FIT && FIT.part === "clothes";
  setInterval(() => { if (gp && SX.S.page !== ID && !fitOpen()) gpClose(); }, 500);
  setInterval(() => { if (dock && !fitOpen() && (SX.S.page !== ID || (tab !== "shop" && tab !== "year" && tab !== "fly"))) setDock(false); }, 300);
  function tryGear(id) {
    if (!id) return;
    if (!dock) setDock(true);
    act("tryOn", { id });
  }
  // v1.2.0 หน้าต่างเลือกชุดแบบตารางรูป (แทนรายการตัวหนังสือ): คลิก / ↑↓←→ = เลื่อนและลองใส่ · Enter / ดับเบิลคลิก = เลือก
  // Q / E = หมุนตัว · Delete = ซ่อนชิ้นที่ใส่แล้วมองไม่เห็น · Esc = ปิด · รูปจากเว็บตามเพศที่เลือก (👦/👧)
  let gp = null;   // { ids, i, cur, fn, timer, title }
  const GCOLS = () => (dock ? 3 : 5);
  function gpBox() { return document.getElementById("pkc-grid"); }
  function gpPlace() {
    const box = gpBox(); if (!box) return;
    placeBox(box);
    box.style.setProperty("--cols", String(GCOLS()));
  }
  // v1.4.0 วางหน้าต่างทับเมนู แต่ไม่ให้หลุดขอบจอ (หน้าเลื่อนลงอยู่ = ส่วนบนของเมนูพ้นจอไปแล้ว)
  function placeBox(box) {
    const app = document.querySelector(".app"), r = app ? app.getBoundingClientRect() : null;
    if (!r || r.width <= 200) { Object.assign(box.style, { left: "10vw", top: "7vh", width: "80vw", height: "86vh" }); return; }
    const top = Math.max(0, r.top), bottom = Math.min(window.innerHeight, r.bottom);
    Object.assign(box.style, { left: r.left + "px", top: top + "px", width: r.width + "px", height: Math.max(240, bottom - top) + "px" });
  }
  function gpDraw() {
    const box = gpBox(); if (!box || !gp) return;
    const tiles = gp.ids.map((id, k) => `<button class="pkc-gt${k === gp.i ? " on" : ""}${id === gp.cur ? " cur" : ""}" data-gi="${k}" title="${esc(id)}">${pic(id, "")}<span>${esc(charm(id) ? pretty(id) : id)}</span></button>`).join("");
    box.innerHTML = `<div class="pkc-gh"><b>${esc(gp.title)}</b><span class="grow"></span><button class="btn sm" data-gturn="-45" title="หมุนซ้าย (Q)">⟲</button><button class="btn sm" data-gturn="45" title="หมุนขวา (E)">⟳</button><button class="btn sm" data-gclose>✕</button></div>
      <div class="pkc-gb">${tiles || `<div class="empty">ไม่มีชุดในช่องนี้</div>`}</div>
      <div class="pkc-gf"><span class="pkc-mu grow">${gp.i >= 0 ? `กำลังลอง: ${esc(charm(gp.ids[gp.i]) ? pretty(gp.ids[gp.i]) : gp.ids[gp.i])}` : "คลิกรูป หรือกดลูกศร เพื่อลองใส่"} · Enter เลือก · Q/E หมุน · Delete ซ่อน · Esc ปิด</span><button class="btn sm" data-ghide ${gp.i >= 0 ? "" : "disabled"}>🙈 ซ่อน</button><button class="btn sm p" data-gok ${gp.i >= 0 ? "" : "disabled"}>✔ เลือกชิ้นนี้</button></div>`;
    const on = box.querySelector(".pkc-gt.on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function gpClose() { const box = gpBox(); if (box) box.remove(); if (gp) clearTimeout(gp.timer); gp = null; }
  function gpOpen(title, ids, cur, fn) {
    gpClose();
    gp = { ids: ids.slice(), i: -1, cur: cur || "", fn, timer: 0, title };
    const box = document.createElement("div"); box.id = "pkc-grid"; document.body.appendChild(box);
    box.addEventListener("click", (e) => {
      const t = e.target.closest("[data-gi],[data-gturn],[data-gclose],[data-gok],[data-ghide]"); if (!t || !gp) return;
      if (t.dataset.gclose !== undefined) return gpClose();
      if (t.dataset.gturn) return act("fitView", { turn: Number(t.dataset.gturn) || 0 });
      if (t.dataset.gok !== undefined) return gpPick();
      if (t.dataset.ghide !== undefined) return gpHide();
      gpGo(Number(t.dataset.gi));
    });
    box.addEventListener("dblclick", (e) => { const t = e.target.closest("[data-gi]"); if (t && gp) { gp.i = Number(t.dataset.gi); gpPick(); } });
    gpPlace(); gpDraw();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function gpGo(k) {
    if (!gp || !gp.ids.length) return;
    gp.i = Math.max(0, Math.min(gp.ids.length - 1, k));
    const id = gp.ids[gp.i];
    gpDraw();
    clearTimeout(gp.timer);
    gp.timer = setTimeout(() => { if (gp && gp.ids[gp.i] === id) { tryGear(id); setTimeout(gpPlace, 50); } }, 250);
  }
  function gpPick() { if (!gp || gp.i < 0) return; const id = gp.ids[gp.i], fn = gp.fn; gpClose(); fn(id); }
  function gpHide() {
    if (!gp || gp.i < 0) return;
    if (charm(gp.ids[gp.i])) { SX.toast("ของตกแต่งซ่อนไม่ได้", false); return; }
    act("gearHide", { id: gp.ids[gp.i] });
    gp.ids.splice(gp.i, 1);
    if (!gp.ids.length) { gp.i = -1; gpDraw(); return; }
    gpGo(Math.min(gp.i, gp.ids.length - 1));
  }
  window.addEventListener("resize", gpPlace);
  document.addEventListener("keydown", (e) => {
    if (!gp) return;
    if (!gpBox()) { gp = null; return; }
    const k = e.key, c = GCOLS(), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c }[k];
    if (mv) { stop(); gpGo(gp.i < 0 ? 0 : gp.i + mv); return; }
    const l = /^Key[A-Z]$/.test(e.code || "") ? e.code.slice(3).toLowerCase() : String(k || "").toLowerCase();   // ตำแหน่งปุ่ม แป้นไทยก็กดได้
    if (l === "q" || l === "e") { stop(); act("fitView", { turn: l === "q" ? -45 : 45 }); return; }
    if (k === "Enter") { stop(); gpPick(); return; }
    if (k === "Delete") { stop(); gpHide(); return; }
    if (k === "Escape") { stop(); gpClose(); }
  }, true);

  // ---------------- ข้อมูลที่ใช้บ่อย ----------------
  const shops = () => (X && X.shops) || [];
  const curShop = () => shops().find((s) => s.id === shopId) || null;
  const myG = () => (X && X.myG === "F" ? "F" : "M");
  // v1.7.0 ชุดจากม็อดที่ใส่ได้เฉพาะเพศ: { รหัส: "M"|"F" }
  const modG = () => { const o = {}; for (const r of ((X && X.mods) || {}).rows || []) if (r.g) o[r.id] = r.g; return o; };
  const sexOk = (id, g, mg) => !mg[id] || mg[id] === g;
  // v1.8.0 ชุดจากม็อด (ใส่แบบของตกแต่ง) อยู่ในช่องของเกมที่ตรงกัน เฉพาะหน้าร้าน (ชุดประจำปี / ชุดการบินใช้ไม่ได้)
  const modsIn = (slot) => ((X && X.charms) || []).filter((c) => c.mod && c.nat === slot).map((c) => c.id);
  function gearFor(slot) {
    const all = [...new Set([...(((X && X.gear) || {})[slot] || []), ...(tab === "shop" ? modsIn(slot) : [])])], hid = new Set(((X && X.hidden) || {})[myG()] || []), q = find.trim().toLowerCase();
    const sold = new Set(tab === "shop" && !fitOpen() ? ((curShop() || {}).lines || []).map((x) => x.id) : []);
    const mg = modG(), g = myG();
    return all.filter((x) => !hid.has(x) && !sold.has(x) && sexOk(x, g, mg) && (!q || x.toLowerCase().includes(q)));
  }
  // ของตกแต่งที่ยังไม่ได้วางขายในร้านนี้ ตามเพศที่ลองอยู่ (พิมพ์ค้น = เห็นทั้งสองเพศ) · ค้นได้ทั้งชื่อไทยและรหัส
  function charmList() {
    const q = find.trim().toLowerCase(), g = myG(), sold = new Set(((curShop() || {}).lines || []).map((x) => x.id));
    return ((X && X.charms) || []).filter((c) => !c.mod && (!c.g || c.g === g || q) && !sold.has(c.id) && (!q || `${c.id} ${c.name}`.toLowerCase().includes(q))).map((c) => c.id);
  }
  const houseText = (hs) => (hs && hs.length ? hs.map(houseTh).join(" / ") : "ทุกบ้าน");
  const yearText = (ys) => (ys && ys.length ? ys.map(yearTh).join(" / ") : "ทุกปี");
  // แถบลองชุด: เลิกลอง · 👦/👧 เพศที่ลอง · หมุน · หด/ขยาย (ใช้ทั้งแท็บชุดที่ขาย และชุดประจำปี)
  function fitBar() {
    const g = myG();
    const gb = dock ? [["M", "👦 ชาย"], ["F", "👧 หญิง"]].map(([k, l]) => `<button class="btn sm ${g === k ? "on p" : ""}" data-pkc="fitg" data-v="${k}" title="ลองชุดเป็น${k === "F" ? "ผู้หญิง" : "ผู้ชาย"} (ชั่วคราว)">${l}</button>`).join("") : "";
    const note = dock && X.realG && g !== X.realG ? ` · ลองเป็น${g === "F" ? "หญิง" : "ชาย"}${X.swapCap === false ? " (เกมสลับร่างไม่ได้ แสดงรายชื่อของเพศนี้)" : ""}` : "";
    return `<div class="sec"><span class="grow">ลองชุดบนตัวคุณ${X.trying ? ` · กำลังลอง ${esc(X.trying)}` : ""}${esc(note)}</span>${X.trying ? `<button class="btn sm" data-pkc="tryend">↩ เลิกลอง</button>` : ""}${gb}${dock ? `<button class="btn sm" data-pkc="turn" data-v="-45" title="หมุนซ้าย">⟲</button><button class="btn sm" data-pkc="turn" data-v="45" title="หมุนขวา">⟳</button>` : ""}<button class="btn sm" data-pkc="dock">${dock ? "⤢ ขยายกลับ" : "⇥ หดไปทางขวา"}</button></div>`;
  }
  const cur = () => (X && X.currency ? " " + X.currency : "");

  // =====================================================================
  // แท็บ 👗 ชุดที่ขาย
  // =====================================================================
  function draftBox() {
    const d = draft, s = slotInfo(slotOf(d.id)), trying = X.trying === d.id;
    const hs = (X.houses || []).map(([h, th]) => `<button class="${d.houses.includes(h) ? "on" : ""}" data-pkc="dhouse" data-v="${esc(h)}">${esc(th)}</button>`).join("");
    return `<div class="pkc-box">
      ${SX.row("", pic(d.id, d.pic), esc(d.editing ? `แก้ชุด: ${d.name || pretty(d.id)}` : "ชุดใหม่ที่จะวางขาย"), `${esc(s.icon)} ${esc(s.th)} · ${esc(d.id)}`, "", false)}
      <div class="pkc-f"><label>ชื่อที่ผู้เล่นเห็น</label><input id="pkc-dname" class="in" maxlength="40" value="${esc(d.name)}"></div>
      <div class="pkc-f"><label>ราคา${esc(cur())}</label><input id="pkc-dprice" class="in" type="number" min="0" max="10000000" value="${esc(d.price)}"></div>
      <div class="pkc-f"><label>ขายให้บ้าน</label><div class="tabs pkc-wrap"><button class="${d.houses.length ? "" : "on"}" data-pkc="dhouse" data-v="">ทุกบ้าน</button>${hs}</div></div>
      <div class="pkc-f"><label>ขายให้ปี</label><div class="tabs pkc-wrap"><button class="${d.years.length ? "" : "on"}" data-pkc="dyear" data-v="">ทุกปี</button>${(X.years || []).map(([y, th]) => `<button class="${d.years.includes(y) ? "on" : ""}" data-pkc="dyear" data-v="${y}">${esc(th)}</button>`).join("")}</div>${X.schoolOk ? "" : `<div class="pkc-mu">ไม่พบ Portkey_School · ตอนนี้ขายให้ทุกปีไปก่อน</div>`}</div>
      <div class="pkc-acts"><button class="btn sm" data-pkc="try" data-v="${esc(d.id)}">${trying ? "👁 กำลังลอง" : "👁 ลองใส่"}</button>
        ${d.editing || charm(d.id) ? "" : `<button class="btn sm" data-pkc="dhide" title="ใส่แล้วมองไม่เห็น">🙈 ซ่อนชิ้นนี้</button>`}
        <span class="grow"></span><button class="btn sm" data-pkc="dcancel">ยกเลิก</button><button class="btn sm p" data-pkc="dsave">💾 ${d.editing ? "บันทึก" : "วางขาย"}</button></div></div>`;
  }
  function shopTab() {
    const out = [];
    if (!X.shopOk) return `<div class="pkc-tip off">ไม่พบ Portkey_Shop (พิมพ์ ensure Portkey_Shop) ร้านชุดใช้ NPC ของร้านค้า</div>`;
    const list = shops();
    if (!list.length) return `<div class="pkc-tip">ยังไม่มีร้านชุด · ไปที่เมนู <b>🏪 ร้านค้า</b> สร้างร้านใหม่หรือกดแก้ร้าน แล้วเลือกประเภทร้าน <b>👗 ร้านชุด</b> จากนั้นกลับมาหน้านี้เพื่อเลือกชุดที่ขาย</div>`;
    if (!list.some((s) => s.id === shopId)) shopId = list[0].id;
    const shop = curShop();
    out.push(`<div class="tabs pkc-wrap">${list.map((s) => `<button class="${s.id === shopId ? "on" : ""}" data-pkc="shop" data-v="${esc(s.id)}">👗 ${esc(s.name)} (${s.lines.length})</button>`).join("")}</div>`);
    if (!X.bagOk) out.push(`<div class="pkc-tip off">ไม่พบ Portkey_Bag ผู้เล่นยังซื้อชุดไม่ได้</div>`);
    out.push(fitBar());
    if (draft) out.push(draftBox());
    // เลือกชุดใหม่
    const lists = X.gear;
    out.push(`<div class="sec h"><span class="grow">➕ เพิ่มชุดเข้าร้าน</span><button class="btn sm" data-pkc="typeid">✏️ ใส่รหัสเอง</button></div>`);
    const nCh = charmList().length, chBtn = `<button class="btn sm" data-pkc="cpick" ${nCh && X.charmOk ? "" : "disabled"}>✨ ของตกแต่ง (${nCh})</button>`;
    if (!X.charmOk) out.push(`<div class="pkc-tip off">ของตกแต่ง (หูแมว ปีก หน้ากาก) ใช้ไม่ได้ · ต้องอัปเดต ArcaneMP</div>`);
    if (!lists) out.push(`<div class="pkc-acts pkc-wrap" style="padding:4px 8px">${chBtn}</div>`);
    if (!lists) out.push(`<div class="pkc-tip off">เกมยังไม่ส่งรายชื่อชุดมา ใส่รหัสเองได้ (เช่น Outfit_001_Basic)</div>`);
    else {
      out.push(`<div class="rw"><input id="pkc-find" class="in" style="flex:1" maxlength="40" placeholder="ค้นรหัสชุด เช่น Gryf, Huff, Basic หรือชื่อของตกแต่ง เช่น หูแมว" value="${esc(find)}" /></div>`);
      const nHid = (((X.hidden || {})[myG()]) || []).length;
      if (nHid) out.push(`<div class="pkc-tip off">ซ่อนชุดที่ใส่แล้วไม่ขึ้นไว้ ${nHid} ชิ้น (รายการ${myG() === "F" ? "หญิง" : "ชาย"} ใช้ร่วมกับเมนูชุดประจำบ้าน) <button class="btn sm" data-pkc="unhide">คืนทั้งหมด</button></div>`);
      const btns = (X.slots || []).map((s) => { const n = gearFor(s.id).length; return `<button class="btn sm" data-pkc="pick" data-v="${esc(s.id)}" ${n ? "" : "disabled"}>${esc(s.icon)} ${esc(s.th)} (${n})</button>`; }).join("");
      out.push(`<div class="pkc-acts pkc-wrap" style="padding:4px 8px">${btns}${chBtn}</div>`);
      out.push(`<div class="pkc-mu" style="padding:2px 10px">เปิดรายการแล้วกด ↑↓ ลองใส่ทีละชิ้น · ←→ หมุนตัว · Delete ซ่อนชิ้นที่มองไม่เห็น · Enter เลือก</div>`);
    }
    // ชุดที่วางขายอยู่
    out.push(`<div class="sec h"><span class="grow">ชุดที่วางขายใน ${esc(shop.name)} (${shop.lines.length})</span>${shop.lines.length && X.recPrice ? `<button class="btn sm" data-pkc="rec">💰 ใช้ราคาที่แนะนำ</button>` : ""}</div>`);
    if (!shop.lines.length) out.push(`<div class="empty">ยังไม่มีชุดในร้านนี้</div>`);
    shop.lines.forEach((l, i) => {
      const s = slotInfo(l.slot);
      const right = `<div class="pkc-acts"><button class="btn sm" data-pkc="try" data-v="${esc(l.id)}">${X.trying === l.id ? "👁 ลองอยู่" : "👁"}</button><button class="btn sm" data-pkc="edit" data-v="${esc(l.id)}">✏️</button><button class="btn sm" data-pkc="pic" data-v="${esc(l.id)}" title="ลิงก์รูป">🖼</button><button class="btn sm" data-pkc="up" data-v="${esc(l.id)}" ${i ? "" : "disabled"}>↑</button><button class="btn sm" data-pkc="down" data-v="${esc(l.id)}" ${i < shop.lines.length - 1 ? "" : "disabled"}>↓</button><button class="btn sm d" data-pkc="del" data-v="${esc(l.id)}">ลบ</button></div>`;
      out.push(SX.row("", pic(l.id, l.pic), esc(l.name), `${esc(s.th)} · ${fmt(l.price)}${esc(cur())} · ${esc(houseText(l.houses))} · ${esc(yearText(l.years))} · ${esc(l.id)}`, right, false));
    });
    return out.join("");
  }

  // =====================================================================
  // แท็บ 🎓 ชุดประจำปี: เลือกปี › บ้าน (ทุกบ้าน = ใช้กับทุกบ้าน · บ้าน = ทับเฉพาะช่องที่ตั้ง) › ตั้งทีละช่อง
  // =====================================================================
  // yG: "" = ชายและหญิงใช้เหมือนกัน · M / F = ทับเฉพาะเพศนั้น (เก็บแยกคีย์ เช่น "all:F")
  const yKey = () => (yHouse || "all") + (yG ? ":" + yG : "");
  const G_TH = { "": "ชายและหญิง", M: "ชาย", F: "หญิง" };
  /** ช่องที่ไม่ได้ตั้งในชุดที่กำลังแก้ จะได้ของจากที่ไหน */
  function yearFrom(slot) {
    const keys = [];
    if (yG && yHouse) keys.push([yHouse, `${houseTh(yHouse)} (ชายและหญิง)`], ["all:" + yG, `ทุกบ้าน (${G_TH[yG]})`]);
    if (yHouse || yG) keys.push(["all", "ทุกบ้าน (ชายและหญิง)"]);
    for (const [k, th] of keys) { const id = yearMap(yYear, k)[slot]; if (id) return { id, th }; }
    return null;
  }
  function yearMap(y, h) { const d = ((X && X.yearOutfits) || {})[String(y)] || {}; return d[h || "all"] || {}; }
  function yearTab(inFit) {
    const out = [];
    if (!X.schoolOk) out.push(`<div class="pkc-tip off">ไม่พบ Portkey_School (ระบบลงทะเบียนเรียน) · ตั้งชุดไว้ก่อนได้ แต่จะยังไม่เข้าตู้และไม่เปลี่ยนชุดให้จนกว่าจะเปิด Portkey_School</div>`);
    out.push(`<div class="pkc-tip">ชุดของปีที่ผู้เล่นอยู่ <b>เข้าตู้เสื้อผ้าให้เอง</b> (ไม่ต้องซื้อ) · พอปีในบัตรนักเรียนเปลี่ยน (เลื่อนชั้น หรือแอดมินแก้) <b>ใส่ชุดประจำปีใหม่ให้ทันที</b> · ชุดปีเก่ายังอยู่ในตู้</div>`);
    if (!inFit) out.push(`<div class="tabs pkc-wrap">${(X.years || []).map(([y, th]) => { const n = Object.keys(yearMap(y)).length + HOUSES_OF().reduce((a, h) => a + Object.keys(yearMap(y, h)).length, 0); return `<button class="${yYear === y ? "on" : ""}" data-pkc="yy" data-v="${y}">🎓 ${esc(th)}${n ? ` (${n})` : ""}</button>`; }).join("")}</div>`);
    if (!inFit) out.push(`<div class="tabs pkc-wrap"><button class="${yHouse ? "" : "on"}" data-pkc="yh" data-v="">ทุกบ้าน</button>${(X.houses || []).map(([h, th]) => `<button class="${yHouse === h ? "on" : ""}" data-pkc="yh" data-v="${esc(h)}">${esc(th)}</button>`).join("")}</div>`);
    out.push(fitBar());
    const m = yearMap(yYear, yKey());
    if (X.gear) out.push(`<div class="rw"><input id="pkc-find" class="in" style="flex:1" maxlength="40" placeholder="ค้นรหัสชุด เช่น Gryf, Huff, Raven, Slyth, Basic" value="${esc(find)}" /></div>`);
    out.push(`<div class="sec h"><span class="grow">ชุดประจำ${esc(yearTh(yYear))} · ${esc(yHouse ? houseTh(yHouse) : "ทุกบ้าน")} · ${G_TH[yG]}</span></div>`);
    for (const s of X.slots || []) {
      const id = m[s.id] || "", from = id ? null : yearFrom(s.id), inherit = from ? from.id : "";
      const sub = id ? esc(id) : inherit ? `ใช้ของ ${esc(from.th)}: ${esc(inherit)}` : "ไม่ได้ตั้ง (ใช้ชุดพื้นฐานให้เอง)";
      const n = gearFor(s.id).length;
      const right = `<div class="pkc-acts">${id ? `<button class="btn sm" data-pkc="try" data-v="${esc(id)}">${X.trying === id ? "👁 ลองอยู่" : "👁"}</button>` : ""}<button class="btn sm" data-pkc="ypick" data-v="${esc(s.id)}" ${X.gear ? (n ? "" : "disabled") : ""}>${id ? "เปลี่ยน" : "เลือก"}</button>${X.gear ? "" : `<button class="btn sm" data-pkc="ytype" data-v="${esc(s.id)}">✏️ รหัส</button>`}${id ? `<button class="btn sm d" data-pkc="yclear" data-v="${esc(s.id)}">ล้าง</button>` : ""}</div>`;
      out.push(SX.row("", id || inherit ? pic(id || inherit, "") : `<span class="ic">${esc(s.icon)}</span>`, esc(s.th), sub, right, false));
    }
    out.push(`<div class="pkc-mu" style="padding:6px 10px">กดเลือกแล้วใช้ ↑↓ ลองใส่ทีละชิ้น · ←→ หมุน · Delete ซ่อน · Enter เลือก</div>`);
    return out.join("");
  }
  // =====================================================================
  // แท็บ 🧹 ชุดการบิน: แยกชาย / หญิง · ตั้งทีละช่อง (ช่องที่ไม่ตั้ง = ไม่เปลี่ยนตอนใส่)
  // =====================================================================
  let fG = "";   // เพศที่กำลังตั้ง ("" = ตามเพศที่ลองอยู่)
  const flyG = () => fG || myG();
  function flyTab() {
    const out = [], g = flyG(), m = ((X.flying || {})[g]) || {};
    if (!X.bagOk) out.push(`<div class="pkc-tip off">ไม่พบ Portkey_Bag · ไอเท็มชุดการบินยังไม่ขึ้นในกระเป๋า</div>`);
    out.push(`<div class="pkc-tip">ไอเท็ม <b>🧹 ชุดการบิน</b> อยู่ในกระเป๋า หมวด 👔 ชุด (รหัส <b>${esc(X.flyItem || "clothes_flying")}</b>) · ให้ผู้เล่นได้ หรือวางขายในร้านขายของ · ผู้เล่นคลิกขวา > ใส่ชุดการบิน = เปลี่ยน <b>เฉพาะช่องที่ตั้งไว้</b> · อีกครั้ง = ถอด ใส่ชุดเดิมคืน · ระบบเลือกชุดตามเพศของตัวละครเอง</div>`);
    out.push(`<div class="tabs">${[["M", "👦 ชุดผู้ชาย"], ["F", "👧 ชุดผู้หญิง"]].map(([k, l]) => `<button class="${g === k ? "on" : ""}" data-pkc="fg" data-v="${k}">${l} (${Object.keys(((X.flying || {})[k]) || {}).length})</button>`).join("")}</div>`);
    out.push(fitBar());
    if (X.gear) out.push(`<div class="rw"><input id="pkc-find" class="in" style="flex:1" maxlength="40" placeholder="ค้นรหัสชุด เช่น Gryf, Huff, Raven, Slyth, Basic" value="${esc(find)}" /></div>`);
    out.push(`<div class="sec h"><span class="grow">ชุดการบิน${g === "F" ? "ผู้หญิง" : "ผู้ชาย"}</span></div>`);
    for (const s of X.slots || []) {
      const id = m[s.id] || "", n = gearForG(s.id, g).length;
      const right = `<div class="pkc-acts">${id ? `<button class="btn sm" data-pkc="try" data-v="${esc(id)}">${X.trying === id ? "👁 ลองอยู่" : "👁"}</button>` : ""}<button class="btn sm" data-pkc="fpick" data-v="${esc(s.id)}" ${X.gear ? (n ? "" : "disabled") : ""}>${id ? "เปลี่ยน" : "เลือก"}</button>${X.gear ? "" : `<button class="btn sm" data-pkc="ftype" data-v="${esc(s.id)}">✏️ รหัส</button>`}${id ? `<button class="btn sm d" data-pkc="fclear" data-v="${esc(s.id)}">ล้าง</button>` : ""}</div>`;
      out.push(SX.row("", id ? pic(id, "") : `<span class="ic">${esc(s.icon)}</span>`, esc(s.th), id ? esc(id) : "ไม่ได้ตั้ง (ไม่เปลี่ยนช่องนี้)", right, false));
    }
    return out.join("");
  }
  // รายชื่อชุดของช่องนี้ ไม่เอาชิ้นที่ซ่อนไว้ของเพศนี้
  function gearForG(slot, g) {
    const all = ((X && X.gear) || {})[slot] || [], hid = new Set(((X && X.hidden) || {})[g] || []), q = find.trim().toLowerCase(), mg = modG();
    return all.filter((x) => !hid.has(x) && sexOk(x, g, mg) && (!q || x.toLowerCase().includes(q)));
  }
  const HOUSES_OF = () => ((X && X.houses) || []).map((x) => x[0]);

  // =====================================================================
  // แท็บ 📍 ตู้เสื้อผ้า / ร้านตัดผม
  // =====================================================================
  function pointsTab() {
    const out = [];
    out.push(`<div class="pkc-tip">ร้านชุดใช้ NPC ของ 🏪 ร้านค้า · ตรงนี้วางตู้เสื้อผ้า (ผู้เล่นกด ${esc(String(X.settings.keys.use).toUpperCase())} เปลี่ยนชุด บันทึกเซต) และร้านตัดผม (นั่งเก้าอี้ แก้ผม หนวด ผิวหน้า คิ้ว) ตรงที่คุณยืน</div>`);
    out.push(`<div class="pkc-acts" style="padding:4px 8px"><button class="btn sm p" data-pkc="here" data-v="wardrobe">➕ 🚪 ตู้เสื้อผ้าตรงนี้</button><button class="btn sm p" data-pkc="here" data-v="barber">➕ ✂️ ร้านตัดผมตรงนี้</button></div>`);
    const list = X.points || [];
    if (!list.length) out.push(`<div class="empty">ยังไม่มีจุด</div>`);
    for (const p of list) {
      const isB = p.kind === "barber", editing = X.seatEditing === p.id;
      const right = `<div class="pkc-acts"><button class="btn sm" data-pkc="ptgo" data-v="${esc(p.id)}">📍 ไปดู</button><button class="btn sm" data-pkc="ptname" data-v="${esc(p.id)}">✏️</button><button class="btn sm" data-pkc="ptrange" data-v="${esc(p.id)}">📏</button><button class="btn sm" data-pkc="ptmove" data-v="${esc(p.id)}" title="ย้ายมาตรงที่ฉันยืน">🚶</button>${isB ? `<button class="btn sm ${editing ? "on" : ""}" data-pkc="seat" data-v="${esc(p.id)}">🪑 ลองนั่ง</button>` : ""}<button class="btn sm d" data-pkc="ptdel" data-v="${esc(p.id)}">ลบ</button></div>`;
      out.push(SX.row("", `<span class="ic">${isB ? "✂️" : "🚪"}</span>`, esc(p.name), `${isB ? "ร้านตัดผม" : "ตู้เสื้อผ้า"} · ระยะ ${(p.r / 100).toFixed(1)} ม.${isB && !p.seat ? " · ยังไม่ได้ตั้งที่นั่ง" : ""}`, right, false));
      if (editing) {
        const nb = (k, v, l) => `<button class="btn sm" data-pkc="nudge" data-id="${esc(p.id)}" data-k="${k}" data-v="${v}">${l}</button>`;
        out.push(`<div class="pkc-box"><div class="pkc-mu">กำลังนั่งให้ดู กดปุ่มขยับทีละ 2 ซม. (หมุนทีละ 5°) จนนั่งพอดีเก้าอี้ แล้วกด ✅ เสร็จ</div>
          <div class="pkc-acts pkc-wrap">${nb("up", 2, "⬆️ ขึ้น")}${nb("up", -2, "⬇️ ลง")}${nb("side", -2, "⬅️ ซ้าย")}${nb("side", 2, "➡️ ขวา")}${nb("fwd", 2, "หน้า")}${nb("fwd", -2, "หลัง")}${nb("turn", -5, "⟲")}${nb("turn", 5, "⟳")}
          <span class="grow"></span><button class="btn sm p" data-pkc="seatend">✅ เสร็จ</button></div></div>`);
      }
    }
    return out.join("");
  }

  // =====================================================================
  // แท็บ ⚙️ ตั้งค่า
  // =====================================================================
  function settingsTab() {
    const s = X.settings, k = (v) => esc(String(v || "").toUpperCase());
    const out = [];
    out.push(SX.row(`data-pkc="setkey" data-v="use"`, `<span class="ic">⌨️</span>`, "ปุ่มเปิดตู้เสื้อผ้า / ร้านตัดผม", "ยืนใกล้จุดแล้วกด", `<span class="v">${k(s.keys.use)}</span>`));
    out.push(SX.row(`data-pkc="setkey" data-v="wheel"`, `<span class="ic">🎡</span>`, "ปุ่มวงล้อถอดชุด", "กดที่ไหนก็ได้", `<span class="v">${k(s.keys.wheel)}</span>`));
    out.push(SX.row(`data-pkc="setrange"`, `<span class="ic">📏</span>`, "ระยะเริ่มต้นของจุดใหม่", "ตู้ / ร้านตัดผมที่สร้างใหม่", `<span class="v">${(s.rangeCm / 100).toFixed(1)} ม.</span>`));
    out.push(SX.row(`data-pkc="setmax"`, `<span class="ic">💾</span>`, "เก็บเซตได้สูงสุด", "ต่อตัวละคร", `<span class="v">${s.maxSets} เซต</span>`));
    out.push(SX.row(`data-pkc="setbarber"`, `<span class="ic">✂️</span>`, "ค่าตัดผม", "เก็บตอนกดบันทึกหน้าตาใหม่ · 0 = ฟรี", `<span class="v">${s.barberPrice > 0 ? Number(s.barberPrice).toLocaleString("en-US") + " " + esc(X.currency || "") : "ฟรี"}</span>`));
    out.push(SX.row("", `<span class="ic">🎥</span>`, "กล้องหันมาเห็นทั้งตัว", "ตอนเปิดร้านชุด / ตู้เสื้อผ้า", SX.sw(s.camera, `data-pkc="setcam"`), false));
    // v1.4.0 รูปไอคอนจากคลังรูปของกระเป๋า
    const ic = s.icons || { wheel: {} }, nImg = (X.bagImages || []).length;
    const icRight = (path, emo) => path ? `<img class="pkc-icn" src="${esc(bagImg(path))}" alt=""><span class="v">เปลี่ยน</span>` : `<span class="v">${esc(emo)} ตั้งรูป</span>`;
    out.push(`<div class="pkc-tip">🖼️ ไอคอนวงล้อ ${k(s.keys.wheel)} · เลือกรูปจากคลังรูปของกระเป๋า (${nImg} รูป) · ช่องที่ไม่ตั้ง = ใช้อีโมจิ</div>`);
    for (const sl of (X.wheelSegs || X.slots)) out.push(SX.row(`data-pkc="icon" data-k="wheel" data-v="${esc(sl.id)}"`, `<span class="ic">${esc(sl.icon)}</span>`, `ช่อง${esc(sl.th)}`, ic.wheel[sl.id] ? esc(ic.wheel[sl.id]) : "ใช้ไอคอนเริ่มต้น", icRight(ic.wheel[sl.id], sl.icon)));
    out.push(SX.row(`data-pkc="icon" data-k="set" data-v=""`, `<span class="ic">🧺</span>`, "รูปชุดเซตในกระเป๋า", ic.set ? `${esc(ic.set)} · ใช้กับชุดเซตทุกอัน` : "ใช้อีโมจิ 👔 · ใช้กับชุดเซตทุกอัน", icRight(ic.set, "👔")));
    modSection(out);
    out.push(`<div class="pkc-mu" style="padding:8px 10px">Portkey_Clothes v${esc(X.version)} · ผู้เล่นพิมพ์ /clothescheck ในแชทเพื่อเช็กระบบชุดของตัวเอง</div>`);
    return out.join("");
  }
  // ---------------- v1.7.0 รหัสชุดจากม็อด ----------------
  let modEd = null; // { id, slot, g, name, isNew }
  const MG_TH = { "": "ทุกเพศ", M: "เฉพาะชาย", F: "เฉพาะหญิง" };
  const slotTh = (id) => { const sl = (X.slots || []).find((x) => x.id === id); return sl ? sl.th : id; };
  const slotIc = (id) => { const sl = (X.slots || []).find((x) => x.id === id); return sl ? sl.icon : "🧩"; };
  const inGameTag = () => `<span class="pkc-ok">✨ ของตกแต่ง</span>`;
  function modSection(out) {
    const M = X.mods || { rows: [], removed: [] };
    out.push(`<div class="pkc-tip${M.charmOk === false ? " off" : ""}">🧩 รหัสชุดจากม็อด ${M.rows.length} รหัส · เกมไม่มีชุดจากม็อดในรายชื่อของ จึงใส่แบบของตกแต่ง (เหมือนหูแมว) · ใส่ชุดม็อดช่องไหน ชุดของเกมช่องนั้นถอดออกให้ก่อน ถอดแล้วใส่คืน · วางขายได้ที่แท็บร้านชุด ในช่องของมัน${M.charmOk === false ? " · ⚠️ ArcaneMP ของเซิร์ฟยังใส่ของตกแต่งไม่ได้" : ""}</div>`);
    if (modEd) {
      const e = modEd;
      out.push(`<div class="pkc-modedit">`);
      out.push(SX.row(`data-pkc="mid"`, `<span class="ic">🔤</span>`, "รหัสชุด", e.isNew ? "กดเพื่อพิมพ์รหัส" : "แก้รหัสไม่ได้ (ลบแล้วเพิ่มใหม่)", `<span class="v">${e.id ? esc(e.id) : "พิมพ์รหัส"}</span>`));
      out.push(`<div class="pkc-mu" style="padding:6px 10px 2px">ช่อง</div><div class="tabs pkc-wrap">${(X.slots || []).map((sl) => `<button class="${e.slot === sl.id ? "on" : ""}" data-pkc="mslot" data-v="${esc(sl.id)}">${esc(sl.icon)} ${esc(sl.th)}</button>`).join("")}</div>`);
      out.push(`<div class="pkc-mu" style="padding:6px 10px 2px">ใส่ได้</div><div class="tabs pkc-wrap">${Object.entries(MG_TH).map(([g, th]) => `<button class="${e.g === g ? "on" : ""}" data-pkc="mg" data-v="${g}">${g === "M" ? "👦 " : g === "F" ? "👧 " : ""}${th}</button>`).join("")}</div>`);
      out.push(SX.row(`data-pkc="mname"`, `<span class="ic">🏷️</span>`, "ชื่อไทย", "ผู้เล่นเห็นชื่อนี้ในร้าน / ตู้ · เว้นว่าง = ใช้รหัส", `<span class="v">${e.name ? esc(e.name) : "ตั้งชื่อ"}</span>`));
      out.push(`<div class="pkc-acts" style="padding:8px 10px"><button class="btn" data-pkc="mcancel">ยกเลิก</button><button class="btn primary" data-pkc="msave"${e.id && e.slot ? "" : " disabled"}>💾 บันทึก</button></div>`);
      out.push(`</div>`);
    } else {
      out.push(SX.row(`data-pkc="madd"`, `<span class="ic">➕</span>`, "เพิ่มรหัสชุดจากม็อด", "พิมพ์รหัส เลือกช่อง เพศ และชื่อไทย", `<span class="v">เพิ่ม</span>`));
    }
    for (const r of M.rows) {
      const sub = `${esc(r.id)} · ช่อง${esc(slotTh(r.slot))}${r.g ? ` · ${MG_TH[r.g]}` : ""}${r.builtin ? (r.edited ? " · ตั้งต้น (แก้แล้ว)" : " · ตั้งต้น") : ""}`;
      const right = `${inGameTag()}<div class="pkc-acts">${r.edited ? `<button class="btn sm" data-pkc="mrest" data-v="${esc(r.id)}">↩️</button>` : ""}<button class="btn sm" data-pkc="medit" data-v="${esc(r.id)}">✏️</button><button class="btn sm" data-pkc="mdel" data-v="${esc(r.id)}">🗑</button></div>`;
      out.push(SX.row("", `<span class="ic">${esc(slotIc(r.slot))}</span>`, esc(r.name || r.id), sub, right, false));
    }
    if ((M.removed || []).length) {
      out.push(`<div class="pkc-mu" style="padding:6px 10px">รหัสตั้งต้นที่ลบไว้ (กดคืนได้)</div>`);
      for (const r of M.removed) out.push(SX.row(`data-pkc="mrest" data-v="${esc(r.id)}"`, `<span class="ic">${esc(slotIc(r.slot))}</span>`, esc(r.name || r.id), `${esc(r.id)} · ช่อง${esc(slotTh(r.slot))}`, `<span class="v">↩️ คืน</span>`));
    }
  }
  // v1.4.0 หน้าต่างเลือกรูปจากคลังของ Portkey_Bag
  const bagImg = (p) => (typeof window.PKBagImg === "function" ? window.PKBagImg(p) : "/Portkey_Bag/ui/" + p);
  let ip = null;
  function ipClose() { const b = document.getElementById("pkc-imgs"); if (b) b.remove(); ip = null; }
  function ipDraw() {
    const box = document.getElementById("pkc-imgs"); if (!box || !ip) return;
    const q = ip.q.trim().toLowerCase();
    const list = (X.bagImages || []).filter((x) => !q || `${x.name} ${x.path}`.toLowerCase().includes(q));
    box.querySelector(".pkc-gb").innerHTML = list.length
      ? list.map((x) => `<button class="pkc-gt${x.path === ip.cur ? " cur on" : ""}" data-ipath="${esc(x.path)}" title="${esc(x.path)}"><span class="ic"><img src="${esc(bagImg(x.path))}" alt="" loading="lazy"></span><span>${esc(x.name || x.path.split("/").pop())}</span></button>`).join("")
      : `<div class="empty">${(X.bagImages || []).length ? "ไม่พบรูปที่ค้น" : "คลังรูปของกระเป๋ายังว่าง · เพิ่มรูปได้ที่เมนู 🎒 กระเป๋า > คลังรูป"}</div>`;
  }
  function ipOpen(title, cur, fn) {
    ipClose(); gpClose();
    ip = { cur: cur || "", fn, q: "" };
    const box = document.createElement("div"); box.id = "pkc-imgs"; document.body.appendChild(box);
    placeBox(box);
    box.style.setProperty("--cols", String(GCOLS()));
    box.innerHTML = `<div class="pkc-gh"><b>${esc(title)}</b><input id="pkc-iq" placeholder="ค้นชื่อรูป"><span class="grow"></span><button class="btn sm" data-inone>ไม่ใช้รูป (อีโมจิ)</button><button class="btn sm" data-iclose>✕</button></div><div class="pkc-gb"></div>`;
    box.addEventListener("click", (e) => {
      const t = e.target.closest("[data-ipath],[data-inone],[data-iclose]"); if (!t || !ip) return;
      if (t.dataset.iclose !== undefined) return ipClose();
      const f = ip.fn, v = t.dataset.inone !== undefined ? "" : t.dataset.ipath;
      ipClose(); f(v);
    });
    box.querySelector("#pkc-iq").addEventListener("input", (e) => { if (ip) { ip.q = e.target.value; ipDraw(); } });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); ipClose(); } });
    ipDraw();
  }
  function saveSettings(patch) {
    const s = X.settings;
    act("settingsSave", { keys: { ...s.keys, ...(patch.keys || {}) }, rangeCm: patch.rangeCm ?? s.rangeCm, maxSets: patch.maxSets ?? s.maxSets, camera: patch.camera ?? s.camera, barberPrice: patch.barberPrice ?? s.barberPrice });
  }

  // =====================================================================
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (!P()) return `<div class="empty">คุณไม่มีสิทธิ์ในหน้านี้</div>`;
    const T = [["shop", "👗 ชุดที่ขาย"], ["year", "🎓 ชุดประจำปี"], ["fly", "🧹 ชุดการบิน"], ["pt", "📍 ตู้ / ร้านตัดผม"], ["set", "⚙️ ตั้งค่า"]].filter(([k]) => k !== "year" || !FIT);
    const tabs = `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pkc="tab" data-v="${k}">${l}</button>`).join("")}</div>${SX.links ? SX.links([["shop", "🏪 ไปหน้าร้านค้า"], ["fit", "🎓 ชุดนักเรียน"]]) : ""}`;
    let body = "";
    try { body = tab === "pt" ? pointsTab() : tab === "set" ? settingsTab() : tab === "year" ? yearTab() : tab === "fly" ? flyTab() : shopTab(); } catch (e) { body = `<div class="empty">แสดงหน้านี้ไม่ได้: ${esc(e.message)}</div>`; console.error(e); }
    return `<div class="pkc">${tabs}${body}</div>`;
  }
  const recFor = (id) => { const c = charmList().find((x) => x.id === id), s = c ? c.slot : String(id).split("_")[0]; return (X.recPrice || {})[String(s).replace(/^Mod/, "")] || 100; };
  // v1.11.0 💰 ราคาที่แนะนำ: ดูเดิม → ใหม่ของทุกร้าน ติ๊กออกได้ · ตัวที่ตั้งไว้แพงกว่าราคาเริ่มต้นไม่ติ๊กให้ (ตัวสวย/หรู)
  function recSheet() {
    const rows = shops().flatMap((s) => s.lines.filter((l) => l.rec && l.rec !== l.price).map((l) => ({ k: `${s.id}|${l.id}`, s, l, on: l.price < l.rec })));
    if (!rows.length) { SX.toast("ราคาตรงกับที่แนะนำครบแล้ว"); return; }
    const okText = () => `ใส่ราคา ${rows.filter((r) => r.on).length} ชิ้น`;
    let last = "";
    SX.openSheet(`<h4>💰 ใช้ราคาที่แนะนำ</h4><p>ราคาเริ่มต้นตามประเภท ตัวที่สวยหรือหรูปรับขึ้นเองทีหลังได้</p><div class="pkc-rec">${rows.map((r, i) => { const h = r.s.id === last ? "" : `<div class="pkc-mu">${esc(r.s.name)}</div>`; last = r.s.id; return `${h}<div class="op" data-pick="r:${i}"><span class="pkc-tick">${r.on ? "☑" : "☐"}</span><div>${esc(r.l.name)}<small>${esc(slotInfo(r.l.slot).th)}${r.on ? "" : " · ตั้งไว้แพงกว่าราคาเริ่มต้น"}</small></div><span class="ck">${fmt(r.l.price)} → ${fmt(r.l.rec)}</span></div>`; }).join("")}</div>
      <div class="ba"><button class="btn" data-cancel>ยกเลิก</button><button class="btn p" data-pick="ok" id="pkc-recok">${okText()}</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "ok") { const on = rows.filter((r) => r.on); if (!on.length) { SX.toast("ยังไม่ได้เลือกรายการ", false); return false; } act("lineRec", { items: on.map((r) => r.k) }); return; }
      const i = Number(v.slice(2)), r = rows[i]; if (!r) return false;
      r.on = !r.on;
      const el = document.querySelector(`.pkc-rec [data-pick="r:${i}"] .pkc-tick`), ok = document.getElementById("pkc-recok");
      if (el) el.textContent = r.on ? "☑" : "☐"; if (ok) ok.textContent = okText();
      return false;
    });
  }
  function newDraft(id) {
    id = String(id || "").trim();
    if (!id) return;
    draft = { id, name: pretty(id), price: recFor(id), houses: [], years: [], pic: "", editing: false };
    tryGear(id);
    SX.renderAll();
  }
  function click(e) {
    const el = e.target.closest("[data-pkc]");
    if (!el || el.disabled) return !!e.target.closest(".pkc") && !e.target.closest("input");
    const d = el.dataset, a = d.pkc;
    const shop = curShop();
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "shop") { shopId = d.v; draft = null; SX.renderAll(); return true; }
    if (a === "rec") { recSheet(); return true; }
    if (a === "dock") { setDock(!dock); SX.renderAll(); return true; }
    if (a === "turn") { act("fitView", { turn: Number(d.v) || 0 }); return true; }
    if (a === "try") { tryGear(d.v); return true; }
    if (a === "tryend") { act("tryEnd"); return true; }
    if (a === "unhide") { act("gearUnhide", { g: myG() }); return true; }
    if (a === "pick") {
      const slot = d.v, hit = gearFor(slot).slice(0, 500), s = slotInfo(slot);
      gpOpen(`เลือก${s.th}${find.trim() ? ` (ค้น "${find.trim()}")` : ""} · ${hit.length} ชิ้น`, hit, draft ? draft.id : "", (v) => newDraft(v));
      return true;
    }
    if (a === "cpick") {
      const hit = charmList();
      gpOpen(`เลือกของตกแต่ง${myG() === "F" ? "ผู้หญิง" : "ผู้ชาย"} · ${hit.length} ชิ้น`, hit, draft ? draft.id : "", (v) => newDraft(v));
      return true;
    }
    if (a === "typeid") { SX.askText("ใส่รหัสชุด", "เช่น Outfit_001_Basic หรือ Back_003_Common", "", (v) => { newDraft(v); }, { max: 100, ok: "ต่อไป" }); return true; }
    if (a === "dhouse" && draft) {
      if (!d.v) draft.houses = [];
      else draft.houses = draft.houses.includes(d.v) ? draft.houses.filter((h) => h !== d.v) : [...draft.houses, d.v];
      SX.renderAll(); return true;
    }
    if (a === "dyear" && draft) {
      const y = Number(d.v);
      if (!y) draft.years = [];
      else draft.years = draft.years.includes(y) ? draft.years.filter((x) => x !== y) : [...draft.years, y].sort((p, q) => p - q);
      SX.renderAll(); return true;
    }
    if (a === "fitg") { act("fitGender", { g: d.v }); return true; }
    if (a === "fg") { fG = d.v === "F" ? "F" : "M"; if (dock && fG !== myG()) act("fitGender", { g: fG }); SX.renderAll(); return true; }
    if (a === "fclear") { act("flySet", { g: flyG(), slot: d.v, id: "" }); return true; }
    if (a === "ftype") { const slot = d.v, g = flyG(); SX.askText("ใส่รหัสชุด", "เช่น Outfit_001_Basic", "", (v) => { if (v) act("flySet", { g, slot, id: v }); }, { max: 100, ok: "บันทึก" }); return true; }
    if (a === "fpick") {
      const slot = d.v, g = flyG(), hit = gearForG(slot, g).slice(0, 500), s = slotInfo(slot), cur = (((X.flying || {})[g]) || {})[slot] || "";
      if (g !== myG()) act("fitGender", { g });
      gpOpen(`ชุดการบิน${g === "F" ? "ผู้หญิง" : "ผู้ชาย"} · ${s.th} · ${hit.length} ชิ้น`, hit, cur, (v) => act("flySet", { g, slot, id: v }));
      return true;
    }
    if (a === "yy") { yYear = Number(d.v) || 1; SX.renderAll(); return true; }
    if (a === "yh") { yHouse = d.v || ""; SX.renderAll(); return true; }
    if (a === "yclear") { act("yearSet", { year: yYear, house: yHouse, g: yG, slot: d.v, id: "" }); return true; }
    if (a === "ytype") { const slot = d.v; SX.askText("ใส่รหัสชุด", "เช่น Outfit_001_Basic", "", (v) => { if (v) act("yearSet", { year: yYear, house: yHouse, g: yG, slot, id: v }); }, { max: 100, ok: "บันทึก" }); return true; }
    if (a === "ypick") {
      const slot = d.v, hit = gearFor(slot).slice(0, 500), s = slotInfo(slot), cur = yearMap(yYear, yKey())[slot] || "";
      yPick = { year: yYear, house: yHouse, g: yG, slot };
      gpOpen(`ชุดประจำ${yearTh(yYear)} · ${s.th}${find.trim() ? ` (ค้น "${find.trim()}")` : ""} · ${hit.length} ชิ้น`, hit, cur, (v) => { const yp = yPick; yPick = null; if (yp) act("yearSet", { ...yp, id: v }); });
      return true;
    }
    if (a === "dcancel") { draft = null; SX.renderAll(); return true; }
    if (a === "dhide" && draft) { act("gearHide", { id: draft.id }); act("tryEnd"); draft = null; SX.renderAll(); return true; }
    if (a === "dsave" && draft && shop) {
      const price = Number(draft.price);
      if (!Number.isFinite(price) || price < 0) { SX.toast("ราคาต้องเป็นตัวเลข 0 ขึ้นไป", false); return true; }
      act("lineSave", { shop: shop.id, id: draft.id, name: draft.name, price, houses: draft.houses, years: draft.years });
      draft = null; SX.renderAll(); return true;
    }
    if (a === "edit" && shop) {
      const l = shop.lines.find((x) => x.id === d.v); if (!l) return true;
      draft = { id: l.id, name: l.name, price: l.price, houses: (l.houses || []).slice(), years: (l.years || []).slice(), pic: l.pic || "", editing: true };
      SX.renderAll(); return true;
    }
    if (a === "pic") {
      const l = shop && shop.lines.find((x) => x.id === d.v);
      SX.askText("ลิงก์รูปชุด", "วางลิงก์รูป https://....webp / .png / .jpg · เว้นว่าง = ใช้รูปอัตโนมัติจากเว็บ", "https://", (v) => { act("picSave", { id: d.v, url: v }); }, { value: (l && l.pic) || "", max: 400, ok: "บันทึก" });
      return true;
    }
    if (a === "up" || a === "down") { act("lineMove", { shop: shopId, id: d.v, dir: a }); return true; }
    if (a === "del") {
      const l = shop && shop.lines.find((x) => x.id === d.v);
      SX.askText("เอาชุดออกจากร้าน", `เอา ${l ? l.name : d.v} ออกจากร้าน คนที่ซื้อไปแล้วยังมีชุดนี้อยู่`, null, () => act("lineDel", { shop: shopId, id: d.v }), { ok: "เอาออก", danger: true });
      return true;
    }
    // ---- จุด ----
    if (a === "here") { act("here", { kind: d.v }); return true; }
    if (a === "ptgo") { act("ptGo", { id: d.v }); return true; }
    if (a === "ptmove") { SX.askText("ย้ายจุด", "ย้ายจุดนี้มาตรงที่คุณยืนอยู่ตอนนี้", null, () => act("ptMove", { id: d.v }), { ok: "ย้าย" }); return true; }
    if (a === "ptname") { const p = (X.points || []).find((x) => x.id === d.v); SX.askText("ชื่อจุด", "ผู้เล่นเห็นชื่อนี้บนป้าย", "", (v) => { if (v) act("ptSave", { id: d.v, name: v }); }, { value: p ? p.name : "", max: 30, ok: "บันทึก" }); return true; }
    if (a === "ptrange") {
      const p = (X.points || []).find((x) => x.id === d.v);
      SX.askText("ระยะกดปุ่ม", "ตัวเลข 0.5 ถึง 10 เมตร", "", (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 0.5 || n > 10) { SX.toast("ต้องเป็นตัวเลข 0.5 ถึง 10", false); return false; } act("ptSave", { id: d.v, rangeCm: Math.round(n * 100) }); }, { value: p ? String(p.r / 100) : "2", max: 6, ok: "บันทึก" });
      return true;
    }
    if (a === "ptdel") { const p = (X.points || []).find((x) => x.id === d.v); SX.askText("ลบจุด", `ลบ ${p ? p.name : "จุดนี้"}? เซตชุดของผู้เล่นไม่หาย`, null, () => act("ptDel", { id: d.v }), { ok: "ลบจุด", danger: true }); return true; }
    if (a === "seat") { if (X.seatEditing === d.v) act("seatEnd"); else act("seatEdit", { id: d.v }); return true; }
    if (a === "seatend") { act("seatEnd"); return true; }
    if (a === "nudge") { act("seatNudge", { id: d.id, [d.k]: Number(d.v) || 0 }); return true; }
    // ---- ตั้งค่า ----
    if (a === "setkey") {
      const which = d.v;
      SX.askText(which === "use" ? "ปุ่มเปิดตู้ / ร้านตัดผม" : "ปุ่มวงล้อถอดชุด", "ตัวอักษร ตัวเลข หรือ F1-F12 (เช่น f, g, f4)", "", (v) => { const kk = String(v || "").toLowerCase().trim(); if (!kk) return false; saveSettings({ keys: { [which]: kk } }); }, { value: X.settings.keys[which], max: 8, ok: "บันทึก" });
      return true;
    }
    if (a === "setrange") { SX.askText("ระยะเริ่มต้นของจุดใหม่", "ตัวเลข 0.5 ถึง 10 เมตร", "", (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 0.5 || n > 10) { SX.toast("ต้องเป็นตัวเลข 0.5 ถึง 10", false); return false; } saveSettings({ rangeCm: Math.round(n * 100) }); }, { value: String(X.settings.rangeCm / 100), max: 6, ok: "บันทึก" }); return true; }
    if (a === "setbarber") { SX.askText("ค่าตัดผมต่อครั้ง", "ตัวเลข 0 ถึง 1000000 (0 = ฟรี)", "", (v) => { const n = Number(v); if (String(v).trim() === "" || !Number.isInteger(n) || n < 0 || n > 1e6) { SX.toast("ต้องเป็นจำนวนเต็ม 0 ถึง 1000000", false); return false; } saveSettings({ barberPrice: n }); }, { value: String(X.settings.barberPrice ?? 200), max: 7 }); return true; }
    if (a === "setmax") { SX.askText("เก็บเซตได้สูงสุด", "ตัวเลข 1 ถึง 30 ต่อตัวละคร", "", (v) => { const n = Math.trunc(Number(v)); if (!(n >= 1 && n <= 30)) { SX.toast("ต้องเป็นตัวเลข 1 ถึง 30", false); return false; } saveSettings({ maxSets: n }); }, { value: String(X.settings.maxSets), max: 3, ok: "บันทึก" }); return true; }
    // v1.7.0 รหัสชุดจากม็อด
    if (a === "madd") { modEd = { id: "", slot: "", g: "", name: "", isNew: true }; SX.renderAll(); return true; }
    if (a === "mcancel") { modEd = null; SX.renderAll(); return true; }
    if (a === "mid") { if (!modEd || !modEd.isNew) return true; SX.askText("รหัสชุดจากม็อด", "เช่น Varsity_Gryff1_Common", "", (v) => { const t = String(v || "").trim(); if (!t) return false; const ex = (((X.mods || {}).rows) || []).find((r) => r.id === t); modEd = ex ? { ...ex, isNew: false } : { ...modEd, id: t }; SX.renderAll(); }, { value: modEd.id, max: 100, ok: "ต่อไป" }); return true; }
    if (a === "mslot") { if (modEd) { modEd.slot = d.v; SX.renderAll(); } return true; }
    if (a === "mg") { if (modEd) { modEd.g = d.v; SX.renderAll(); } return true; }
    if (a === "mname") { if (!modEd) return true; SX.askText("ชื่อไทย", "เว้นว่าง = ใช้รหัส", "", (v) => { modEd.name = String(v || "").trim(); SX.renderAll(); }, { value: modEd.name, max: 40, ok: "ตกลง" }); return true; }
    if (a === "msave") { if (!modEd || !modEd.id || !modEd.slot) return true; const e = modEd; modEd = null; act("modSave", { id: e.id, slot: e.slot, g: e.g, name: e.name }); return true; }
    if (a === "medit") { const r = (((X.mods || {}).rows) || []).find((x) => x.id === d.v); if (r) { modEd = { id: r.id, slot: r.slot, g: r.g || "", name: r.name || "", isNew: false }; SX.renderAll(); } return true; }
    if (a === "mdel") { const r = (((X.mods || {}).rows) || []).find((x) => x.id === d.v); SX.askText("ลบรหัสชุดจากม็อด", `ลบ ${r ? r.name || r.id : d.v}? ชุดนี้จะหายจากร้าน / หน้าเลือกชุด${r && r.builtin ? " (รหัสตั้งต้น กดคืนได้ทีหลัง)" : ""}`, null, () => act("modDel", { id: d.v }), { ok: "ลบ", danger: true }); return true; }
    if (a === "mrest") { act("modRestore", { id: d.v }); return true; }
    if (a === "setcam") { saveSettings({ camera: !X.settings.camera }); return true; }
    if (a === "icon") {
      const ic = X.settings.icons || { wheel: {} }, sl = (X.wheelSegs || X.slots).find((x) => x.id === d.v);
      if (d.k === "wheel" && sl) ipOpen(`ไอคอนวงล้อ · ช่อง${sl.th}`, ic.wheel[sl.id], (v) => act("iconSet", { kind: "wheel", slot: sl.id, path: v }));
      else if (d.k === "set") ipOpen("รูปชุดเซตในกระเป๋า", ic.set, (v) => act("iconSet", { kind: "set", path: v }));
      return true;
    }
    return true;
  }
  function input(e) {
    const t = e.target;
    if (!t) return false;
    if (t.id === "pkc-find") { find = t.value; const cp = e.target.selectionStart; SX.renderAll(); caretEnd("pkc-find", cp); return true; }
    if (t.id === "pkc-dname" && draft) { draft.name = t.value; return true; }
    if (t.id === "pkc-dprice" && draft) { draft.price = t.value; return true; }
    return false;
  }
  const page = {
    render, click, input,
    data(d) {
      X = d;
      if (draft && draft.editing && !((curShop() || {}).lines || []).some((x) => x.id === draft.id)) draft = null;
      return !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.closest && document.activeElement.closest(".pkc"));
    },
  };
  if (FIT) FIT.clothes = {
    ok: P, ready: () => !!X, click, input,
    count: (y) => Object.values(((X && X.yearOutfits) || {})[String(y)] || {}).reduce((n, m) => n + Object.keys(m).length, 0),
    render(y, h, g) { yYear = y; yHouse = h; yG = g; return `<div class="pkc">${yearTab(true)}</div>`; },
  };
  SX.registerPage(ID, page);
})();
