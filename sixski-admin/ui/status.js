// =====================================================================
// SIXSKI_Admin v1.39.0: หน้า "สถานะตัวละคร" 5 แท็บ + ปุ่ม ✨ ใช้ค่าที่แนะนำ
// ค่าจริงอยู่ที่ sixski-hud (เลือด มานา หมดสติ เสียง หน้าจอ) · rp-needs (อาหาร น้ำ) · sixski-dungeon (ตารางตามเลเวล)
// SX.form / SX.recommend: ชิ้นส่วนฟอร์มกลาง หน้าของ resource อื่นเรียกใช้ได้ (Portkey_Skills)
// =====================================================================
(() => {
  // ---------- ชิ้นส่วนฟอร์มกลาง ----------
  const form = {
    h: (t) => `<h5>${t}</h5>`,
    row: (label, right, wide) => `<div class="adm-fm-r${wide ? " w" : ""}"><span>${label}</span>${right}</div>`,
    num: (label, attrs, v, unit) => form.row(label, `<span class="adm-fm-v"><input class="in" data-keep="no" inputmode="decimal" maxlength="7" autocomplete="off" aria-label="${esc(label)}" ${attrs} value="${esc(v)}">${unit || ""}</span>`),
    tog: (label, attrs, on, dis) => form.row(label, sw(!!on, `${attrs} aria-label="${esc(label)}"`, dis)),
    btns: (list) => `<span class="adm-fm-b">${list.map(([attrs, label, on, dis]) => `<button ${attrs} class="${on ? "on" : ""}" ${dis ? "disabled" : ""}>${label}</button>`).join("")}</span>`,
    note: (t) => `<div class="adm-fm-n">${t}</div>`,
    tabs: (attr, list, cur, rec) => `<div class="adm-fm-t">${list.map(([id, label]) => `<button ${attr}="${id}" class="${id === cur ? "on" : ""}">${label}</button>`).join("")}${rec ? `<button class="rec" ${rec}>✨ ใช้ค่าที่แนะนำ</button>` : ""}</div>`,
  };
  /** rows = [{ k, label, from, to }] เฉพาะค่าที่ต่างจากที่แนะนำ · same = จำนวนค่าที่ตรงอยู่แล้ว · done(รายการ k ที่ติ๊กไว้) */
  function recommend(title, rows, same, done, note) {
    const tail = [same ? `อีก ${same} ค่าตรงกับที่แนะนำอยู่แล้ว` : "", note || ""].filter(Boolean).join(" · ");
    if (!rows.length) return openSheet(`<h4>✨ ใช้ค่าที่แนะนำ: ${esc(title)}</h4><p>ตรงกับที่แนะนำครบแล้ว ${same} ค่า${note ? ` · ${esc(note)}` : ""}</p><div class="ba"><button class="btn" data-cancel>ปิด</button></div>`);
    openSheet(`<h4>✨ ใช้ค่าที่แนะนำ: ${esc(title)}</h4><p>ติ๊กออกได้ถ้าไม่อยากเปลี่ยน</p>
      <div class="adm-rec-l">${rows.map((r) => `<label class="adm-rec-r"><input type="checkbox" data-rec-k="${esc(r.k)}" checked><span>${esc(r.label)}</span><i>${esc(r.from)}</i><i>→</i><b>${esc(r.to)}</b></label>`).join("")}</div>
      ${tail ? `<p>${esc(tail)}</p>` : ""}<div class="ba"><button class="btn" data-cancel>ปิด</button><button class="btn p" data-ok>ใส่ ${rows.length} ค่า</button></div>`,
      () => { const l = [...$("sheet-box").querySelectorAll("[data-rec-k]:checked")].map((x) => x.dataset.recK); if (!l.length) return false; done(l); return undefined; });
    const box = $("sheet-box"), list = box.querySelector(".adm-rec-l"), okB = box.querySelector("[data-ok]");
    list.addEventListener("change", () => { const n = list.querySelectorAll(":checked").length; okB.textContent = `ใส่ ${n} ค่า`; okB.disabled = !n; });
  }
  window.SX.form = form; window.SX.recommend = recommend;

  // ---------- ช่องทั้งหมดของหน้านี้ ----------
  // [ชื่อ, หน่วย, ต่ำสุด, สูงสุด, อ่าน(h = sixski-hud, n = rp-needs), เขียน(v) → { hud } หรือ { needs }, ค่าแนะนำ]
  const hud = (g, k) => [(h) => (h[g] || {})[k], (v) => ({ hud: { [g]: { [k]: v } } })];
  const mins = (k) => [(h, n) => (n && n.decayPerMinute[k] > 0 ? Math.round(100 / n.decayPerMinute[k]) : 0), (v) => ({ needs: { decayPerMinute: { [k]: v > 0 ? Math.round((100 / v) * 1000) / 1000 : 0 } } })];
  const act = (k) => [(h, n) => (n && n.activity ? n.activity[k] : 1), (v) => ({ needs: { activity: { [k]: v } } })];
  const F = {
    rgRate: ["ฟื้น", "ต่อวินาที", 0.1, 1000, ...hud("regen", "perSec")],
    rgPause: ["โดนตีแล้วพัก", "วินาที", 0, 600, ...hud("regen", "hitPauseSec")],
    rgNeeds: ["ฟื้นเมื่ออาหารและน้ำเกิน", "%", 0, 100, ...hud("regen", "minNeedsPct")],
    mRegen: ["มานาฟื้น", "ต่อวินาที", 0, 1000, ...hud("mana", "regen"), 1],
    mCost: ["ร่าย 1 ครั้งใช้", "มานา", 0, 1000, ...hud("mana", "defaultCost"), 5],
    mBack: ["ร่ายได้อีกเมื่อถึง", "มานา", 1, 1000, ...hud("mana", "unblockAt"), 10],
    food: ["อาหารหมดใน", "นาที", 0, 6000, ...mins("food"), 50],
    water: ["น้ำหมดใน", "นาที", 0, 6000, ...mins("water"), 33],
    idle: ["ยืนเฉยๆ", "เท่า", 0, 5, ...act("idle"), 0.5],
    walk: ["เดิน", "เท่า", 0, 5, ...act("walk"), 1],
    run: ["วิ่งหรือทำงาน", "เท่า", 0, 5, ...act("run"), 1.25],
    stEvery: ["ลดเลือดทุก", "วินาที", 1, 600, ...hud("starve", "everySec"), 10],
    stFood: ["อาหารหมดลด", "%", 0, 100, ...hud("starve", "foodPct"), 2],
    stWater: ["น้ำหมดลด", "%", 0, 100, ...hud("starve", "waterPct"), 2],
    dMin: ["ล้มอยู่นาน", "นาที", 0, 120, ...hud("starve", "downMin")],
    dExp: ["หัก EXP", "EXP", 0, 1000000, ...hud("starve", "expLoss")],
    dHp: ["ตื่นมาพร้อมเลือด", "%", 1, 100, ...hud("starve", "wakeHpPct")],
    dFood: ["ตื่นมาพร้อมอาหาร", "%", 0, 100, ...hud("starve", "reviveFood")],
    dWater: ["ตื่นมาพร้อมน้ำ", "%", 0, 100, ...hud("starve", "reviveWater")],
    sSec: ["ดังทุก", "วินาที", 2, 60, ...hud("starve", "sndSec")],
    sVol: ["ความดัง", "%", 5, 100, ...hud("starve", "sndVol")],
    hScale: ["ขนาด", "%", 30, 300, ...hud("hud", "scale")],
    hLabel: ["ขนาดชื่อ", "%", 50, 300, ...hud("hud", "labelPct")],
    hFade: ["ช่องลัดจางหายใน", "วินาที", 0, 600, ...hud("hud", "hotFadeSec")],
  };
  // สวิตช์: [ชื่อ, อ่าน, เขียน, ค่าแนะนำ]
  const T = {
    mBlock: ["มานาหมดแล้วร่ายไม่ได้", ...hud("mana", "block"), true],
    offline: ["หยุดลดตอนออฟไลน์", (h, n) => !!(n && n.pauseWhileOffline), (v) => ({ needs: { pauseWhileOffline: v } }), true],
    stOn: ["หมดแล้วเลือดลด", ...hud("starve", "on"), true],
    dDown: ["เลือดหมดแล้วล้มรอ", ...hud("starve", "deathDown")],
    snd: ["เสียงเจ็บ", ...hud("starve", "snd")], sndRed: ["ขอบจอแดง", ...hud("starve", "sndRed")],
    banner: ["ป้ายบนจอ", ...hud("starve", "banner")], chat: ["ข้อความในแชท", ...hud("starve", "chat")],
    sway: ["พลิ้วไหว", ...hud("hud", "sway")], showLabel: ["ชื่อเหนือหลอด", ...hud("hud", "showLabel")], showId: ["แสดง ID และชื่อ", ...hud("hud", "showId")],
    lock: ["ล็อก ผู้เล่นย้ายเองไม่ได้", (h) => h.lockLayout, (v) => ({ hud: { lockLayout: v } })],
  };
  const MODE = { game: "ตามเกม", custom: "ตั้งเอง", off: "ไม่ฟื้น" }, LOOK = { cloth: "แบบที่ 1", flame: "แบบที่ 2" };
  const SND = { auto: "ตามเพศ", male: "ชายเจ็บ", female: "หญิงเจ็บ", heart: "หัวใจเต้น" };
  const SND_OLD = { "male-soft": "ชายเบา", "female-soft": "หญิงเบา", "male-long": "ชายร้องยาว" };   // ไม่มีให้เลือกแล้ว แต่ใครตั้งไว้ยังใช้ต่อได้
  const REC = { bar: ["mode", "mRegen", "mCost", "mBlock", "mBack"], need: ["food", "water", "idle", "walk", "run", "offline", "stOn", "stEvery", "stFood", "stWater"] };
  const TABS = [["bar", "เลือด · มานา"], ["need", "หิว · กระหาย"], ["down", "หมดสติ"], ["warn", "เตือน · เสียง"], ["hud", "หน้าจอ HUD"]];
  let tab = "bar", table = false;

  const H = () => S.hudCfg && S.hudCfg.cfg, N = () => S.needsCfg && S.needsCfg.cfg;
  const num = (k, label) => { const f = F[k]; return form.num(label || f[0], `id="st-${k}" data-st="${k}"`, f[4](H(), N()), f[1]); };
  const tog = (k, label) => form.tog(label || T[k][0], `data-stsw="${k}"`, T[k][1](H(), N()));
  function send(p, what) {
    if (p.hud) emit("hdSet", { patch: p.hud, what });
    if (p.needs) emit("ndSet", { patch: p.needs, what });
  }

  // ---------- วาด ----------
  const LVK = { hp: "เลือด", mp: "มานา" };
  function lvSummary() {
    const t = S.lvTable;
    if (!t) return "กำลังโหลด…";
    if (!t.available) return t.reason === "old" ? "ต้องใช้ sixski-dungeon v1.7.0 ขึ้นไป" : t.reason === "error" ? "อ่านตารางไม่ได้ ดู console เซิร์ฟ" : "ไม่พบ sixski-dungeon";
    return ["hp", "mp"].map((k) => { const n = Object.keys(t.set[k]).length; return `${LVK[k]} ${n ? `ตั้งไว้ ${n} เลเวล` : "ยังไม่ตั้ง"}`; }).join(" · ");
  }
  function lvTable() {
    const t = S.lvTable, flat = (H() || { mana: {} }).mana.max || 100, half = Math.ceil(t.rows.length / 2);   // มานาว่างทั้งตาราง = เท่ากันทุกเลเวล
    const cell = (r, k) => `<input class="in${r[k + "Set"] ? " set" : ""}" data-keep="no" data-lvcell="${k}:${r.lv}" aria-label="${LVK[k]} เลเวล ${r.lv}" inputmode="numeric" maxlength="4" value="${r[k + "Set"] ? r[k] : ""}" placeholder="${r[k] != null ? r[k] : k === "mp" ? flat : "—"}">`;
    const col = (l) => `<div><div class="adm-fm-lvr h"><span>เลเวล</span><span>เลือด</span><span>มานา</span></div>${l.map((r) => `<div class="adm-fm-lvr"><span>${r.lv}</span>${cell(r, "hp")}${cell(r, "mp")}</div>`).join("")}</div>`;
    return `<div class="adm-fm-lvb"><span>ใส่แค่บางเลเวลได้ ที่เว้นว่างคิดไล่ระดับให้</span>${form.btns([['data-lvt="fill"', "เติมอัตโนมัติ"], ['data-lvt="clear"', "ล้างตาราง"], ['data-lvt="back"', "‹ กลับ"]])}</div><div class="adm-fm-lv">${col(t.rows.slice(0, half))}${col(t.rows.slice(half))}</div>`;
  }
  const BODY = {
    bar() {
      const h = H(), mode = h.regen.mode, c = mode === "custom", ok = S.lvTable && S.lvTable.available;
      return form.h("เลือด") + form.row("ฟื้นเลือด", form.btns(Object.entries(MODE).map(([k, l]) => [`data-stmode="${k}"`, l, k === mode])), true)
        + (c ? num("rgRate") + num("rgPause") + num("rgNeeds") : "")
        + form.h("มานา") + num("mRegen", "ฟื้น") + num("mCost") + tog("mBlock") + num("mBack")
        + form.h("เลือดและมานาเต็มตามเลเวล") + form.row(lvSummary(), form.btns([['data-lvt="open"', "แก้ตาราง", false, !ok]]), true);
    },
    need() {
      const eat = N() ? form.h("หมดจากเต็มในกี่นาที") + num("food", "อาหาร") + num("water", "น้ำ") + form.h("ลดเร็วขึ้นตามกิจกรรม") + num("idle") + num("walk") + num("run") + tog("offline")
        : form.note(S.needsCfg ? "ไม่พบระบบอาหาร / น้ำ (rp-needs)" : "กำลังโหลด…");
      return eat + form.h("เมื่อหมดแล้ว") + tog("stOn", "เลือดลด") + num("stEvery") + num("stFood") + num("stWater");
    },
    down() {
      const p = H().starve.hospital;
      return tog("dDown") + num("dMin") + num("dExp") + num("dHp") + num("dFood") + num("dWater")
        + form.row(`จุดที่ตื่น: ${p ? "ห้องพยาบาล" : "ตรงที่ล้ม (ยังไม่ได้ตั้งจุด)"}`, form.btns([['data-sthere="1"', "ใช้จุดที่ฉันยืน"], ...(p && can("warp") ? [['data-stgo="1"', "ไปดู"]] : [])]), true);
    },
    warn() {
      const cur = H().starve.sndSet, list = Object.entries(SND).concat(SND_OLD[cur] ? [[cur, SND_OLD[cur]]] : []);
      return form.h("เตือนตอนหิวหรือกระหายจนเลือดลด") + tog("snd") + tog("sndRed") + tog("banner") + tog("chat")
        + form.h("เสียงเจ็บ") + form.row("แบบเสียง", form.btns(list.map(([k, l]) => [`data-stsnd="${k}"`, l, k === cur]).concat([['data-stplay="1"', "▶ ฟัง"]])), true) + num("sSec") + num("sVol");
    },
    hud() {
      const h = H();
      return form.h("หลอดเลือดและมานา") + form.row("แบบ", form.btns(Object.entries(LOOK).map(([k, l]) => [`data-stlook="${k}"`, l, k === h.hud.look]))) + tog("sway") + num("hScale") + tog("showLabel") + num("hLabel") + num("hFade") + tog("showId")
        + form.h("ตำแหน่งบนจอ") + form.row(`จัดวางของแอดมิน: ${h.defLayout ? "ใช้กับทุกคน" : "ยังไม่ได้ตั้ง"}`, form.btns([['data-stlay="edit"', "จัดวาง"], ['data-stlay="reset"', "คืนค่าเดิม", false, !h.defLayout]]), true) + tog("lock");
    },
  };
  RENDER.needscfg = () => {
    const h = S.hudCfg, top = form.tabs("data-sttab", TABS, tab, REC[tab] && !table ? 'data-strec="1"' : "");
    if (!h) return `${top}<div class="empty">กำลังโหลด…</div>`;
    if (!h.available) return `${top}<div class="empty">ไม่พบ sixski-hud</div>`;
    if (!h.cfg.regen || !h.cfg.starve || !("look" in h.cfg.hud) || !("sndSet" in h.cfg.starve)) return `${top}<div class="empty">ต้องใช้ sixski-hud v3.18.0 ขึ้นไป อัปเดตแล้ว restart sixski-hud</div>`;
    if (tab === "bar" && table && S.lvTable && S.lvTable.available) return top + lvTable();
    return `${top}<div class="adm-fm">${BODY[tab]()}</div>`;
  };

  // ---------- ✨ ใช้ค่าที่แนะนำ ----------
  function recPick() {
    const h = H(), n = N(); if (!h) return;
    const diff = [], put = {}; let same = 0;
    for (const k of REC[tab]) {
      if (k === "mode") { if (h.regen.mode === "game") same++; else { diff.push({ k, label: "ฟื้นเลือด", from: MODE[h.regen.mode], to: MODE.game }); put[k] = { hud: { regen: { mode: "game" } } }; } continue; }
      const sw2 = T[k], f = sw2 || F[k], rec = sw2 ? f[3] : f[6], patch = sw2 ? f[2] : f[5];
      if (patch(rec).needs && !n) continue;
      const now = (sw2 ? f[1] : f[4])(h, n), show = (v) => (sw2 ? (v ? "เปิด" : "ปิด") : `${v} ${f[1]}`);
      if (now === rec) { same++; continue; }
      diff.push({ k, label: f[0], from: show(now), to: show(rec) }); put[k] = patch(rec);
    }
    const name = TABS.find((x) => x[0] === tab)[1];
    recommend(name, diff, same, (l) => {
      const all = {};
      const deep = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === "object") deep(a[k] = a[k] || {}, v); else a[k] = v; } };
      for (const k of l) deep(all, put[k]);
      send(all, `ใช้ค่าที่แนะนำ ${name} (${l.length} ค่า)`);
    }, tab === "bar" ? "ตารางตามเลเวลไม่ถูกแตะ" : "");
  }

  // ---------- กด ----------
  const C = $("content"), here = () => S.page === "needscfg" && !S.viewAs;
  C.addEventListener("click", (e) => {
    if (!here()) return;
    const el = e.target.closest("button"); if (!el || el.disabled) return;
    const d = el.dataset, h = H();
    if (d.sttab) { tab = d.sttab; table = false; renderAll(); C.scrollTop = 0; return; }
    if (!h) return;
    if (d.strec) return recPick();
    if (d.stsw) { const t = T[d.stsw], on = !el.classList.contains("on"); return send(t[2](on), `${t[0]} = ${on ? "เปิด" : "ปิด"}`); }
    if (d.stmode) return d.stmode === h.regen.mode ? undefined : send({ hud: { regen: { mode: d.stmode } } }, `ฟื้นเลือด: ${MODE[d.stmode]}`);
    if (d.stsnd) return d.stsnd === h.starve.sndSet ? undefined : send({ hud: { starve: { sndSet: d.stsnd } } }, `เสียงเจ็บ: ${SND[d.stsnd] || SND_OLD[d.stsnd]}`);
    if (d.stplay) return emit("hdSound", { set: h.starve.sndSet });
    if (d.stlook) return d.stlook === h.hud.look ? undefined : send({ hud: { hud: { look: d.stlook } } }, `แบบ UI: ${LOOK[d.stlook]}`);
    if (d.sthere) return askText("ใช้จุดที่ฉันยืน", "ผู้เล่นที่หมดสติจะตื่นตรงที่คุณยืนอยู่ตอนนี้", null, () => emit("hdSet", { patch: { starve: { hospitalFrom: "me" } }, what: "ตั้งจุดที่ตื่น" }), { ok: "ใช้จุดนี้" });
    if (d.stgo) { const p = h.starve.hospital; return p && emit("warp", { x: p.x, y: p.y, z: p.z }); }
    if (d.stlay === "edit") return askText("จัดวาง HUD", "เมนูนี้จะปิด แล้วลากหลอดบนจอได้เลย กด เสร็จ แล้วทุกคนจะเห็นแบบที่คุณจัด", null, () => emit("hdLayout"), { ok: "เริ่มจัด" });
    if (d.stlay === "reset") return askText("คืนค่าเดิม", "ตำแหน่งที่แอดมินจัดไว้จะหายไป กลับเป็นตำแหน่งเริ่มต้น", null, () => emit("hdSet", { patch: { defLayout: null }, what: "คืนจัดวางเดิม" }), { ok: "คืนค่าเดิม", danger: true });
    if (d.lvt) return lvPick(d.lvt);
    return undefined;
  });
  C.addEventListener("change", (e) => {
    const el = e.target, d = el.dataset; if (!here() || !d) return;
    if (d.lvcell) return lvCell(el);
    if (!d.st) return;
    const f = F[d.st], raw = el.value.trim(), v = Number(raw);
    if (raw === "" || !Number.isFinite(v) || v < f[2] || v > f[3]) { el.classList.add("bad"); return toast(`${f[0]}: ใส่ได้ ${f[2]} ถึง ${f[3]}`, false); }
    send(f[5](v), `${f[0]} ${v} ${f[1]}`);
  });
  C.addEventListener("keydown", (e) => { if (here() && e.key === "Enter" && e.target.dataset && (e.target.dataset.st || e.target.dataset.lvcell)) { e.preventDefault(); e.target.blur(); } });
  function lvCell(el) {
    const [kind, lv] = el.dataset.lvcell.split(":"), raw = el.value.trim();
    if (raw === "") return emit("lvtSet", { patch: { set: { kind, lv: Number(lv), value: null } }, what: `${LVK[kind]} Lv ${lv} = ไล่ระดับ` });
    const n = Number(raw);
    if (!/^\d+$/.test(raw) || n < 1 || n > 1000) { el.classList.add("bad"); return toast("ใส่ได้ 1–1000", false); }
    return emit("lvtSet", { patch: { set: { kind, lv: Number(lv), value: n } }, what: `${LVK[kind]} Lv ${lv} = ${n}` });
  }
  function lvPick(k) {
    if (k === "open" || k === "back") { table = k === "open"; renderAll(); C.scrollTop = 0; return undefined; }
    if (k === "clear") return pickList("ล้างตาราง", [["hp", "ล้างเลือด", "กลับไปใช้เลือดเดิมของตัวละคร"], ["mp", "ล้างมานา", "เท่ากันทุกเลเวล"], ["all", "ล้างทั้งสองอย่าง"]], "", (v) => emit("lvtSet", { patch: { clear: v }, what: `ล้างตาราง${v === "all" ? "เลือด + มานา" : LVK[v]}` }));
    return openSheet(`<h4>เติมอัตโนมัติ</h4><div class="fl">ชนิด</div><select id="lf-kind" class="in"><option value="hp">${LVK.hp}</option><option value="mp">${LVK.mp}</option></select>
      <div class="fl">ค่าที่ Lv 1 (1–1000)</div><input id="lf-start" class="in" inputmode="numeric" value="100" />
      <div class="fl">เพิ่มต่อเลเวล (ติดลบได้ · เกิน 1000 = หยุดที่ 1000)</div><input id="lf-step" class="in" inputmode="decimal" value="10" />
      <div class="ba"><button class="btn p" data-ok>เติม</button></div>`, () => {
      const kind = $("lf-kind").value, a = Number($("lf-start").value), b = Number($("lf-step").value);
      if (!(Number.isInteger(a) && a >= 1 && a <= 1000)) { $("lf-start").classList.add("bad"); return false; }
      if (!Number.isFinite(b) || $("lf-step").value.trim() === "") { $("lf-step").classList.add("bad"); return false; }
      return emit("lvtSet", { patch: { fill: { kind, start: a, step: b } }, what: `เติม${LVK[kind]} เริ่ม ${a} +${b}/เลเวล` }) || undefined;
    });
  }
})();
