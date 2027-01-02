// =====================================================================
// Portkey_Effects v3.4.0: หน้าจัดชุดเอฟเฟกต์ (อยู่ในหน้า กระเป๋า ของเมนู ADMIN)
//   ไอเท็ม › ชุดเอฟเฟกต์ : 1 ชุดมีหลายส่วน (ท่าและของในมือ · เสียง · เอฟเฟกต์ · ของโผล่ · สถานะ) แต่ละส่วนตั้งเวลาเริ่มเอง
//   ค้นหาคลัง › เสียง / เอฟเฟกต์
// ตำแหน่ง มือ และท่าของของในมือ ตั้งที่หน้าไอเท็มที่เดียว ที่นี่แค่เลือกของ
// =====================================================================
(() => {
  const FX = window.PKFx;
  if (!FX || FX.loaded) return;
  FX.loaded = true;
  const TAB_ITEMS = "bag-items", TAB_LIB = "bag-lib", SUB = "fxsets";
  const SOUND_BASE = "/Portkey_Effects/ui/sounds/";
  const esc = window.SX.esc, X = () => FX.X, A = { get a() { return FX.A; } };
  const render = () => { const a = document.activeElement; if (a && a.blur && a.tagName === "SELECT") a.blur(); if (A.a) A.a.render(); };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const norm = (t) => String(t || "").toLowerCase();
  const shortName = (p) => (p ? p.slice(p.lastIndexOf("/") + 1).split(".")[0] : "");
  const r1 = (n) => Math.round(n * 10) / 10;

  const PART = { hold: ["✋", "ท่าและของในมือ"], snd: ["🔊", "เสียง"], fx: ["✨", "เอฟเฟกต์"], obj: ["📦", "ของโผล่"], st: ["🩸", "สถานะ"] };
  const DEF = {
    hold: () => ({ t: "hold", prop: "", clip: "", sec: 3, loop: 1, d: 0 }),
    snd: () => ({ t: "snd", file: "", vol: 70, from: 0, to: 0, hear: "me", range: 15, d: 0 }),
    fx: () => ({ t: "fx", path: "", scale: 1, sec: 2, where: "me", d: 0 }),
    obj: () => ({ t: "obj", model: "", where: "front", f: 0, u: 0, yaw: 0, pitch: 0, scale: 1, sec: 3, move: "still", amt: 0, att: [], d: 0 }),
    st: () => ({ t: "st", k: "msg", v: "", d: 0 }),
  };
  const MAX_PARTS = 60;
  const ST = [["msg", "ข้อความกลางจอ", ""], ["hp", "ลดเลือด", "HP"], ["blur", "จอมัว", "วิ"], ["shake", "จอสั่น", "วิ"], ["anim", "เล่นชุดอื่นต่อ", ""]];
  const WHERE = [["me", "ที่ตัว"], ["front", "ตรงหน้า"], ["spot", "ตรงจุด (เช่น กระถาง)"]];
  const MOVES = [["still", "อยู่นิ่ง", 0], ["bob", "ลอยขึ้นลง", 5], ["spin", "หมุน", 90], ["tilt", "เอียงหัวลง", 35], ["grow", "โผล่ขึ้นจากพื้น", 60]];
  // จุดที่เอฟเฟกต์ติดกับของ (ซม. เทียบกับของ) · ปรับละเอียดใน "ปรับในเกม"
  const APOS = [["mid", "กลางของ", 0, 0], ["top", "ด้านบน", 0, 40], ["bottom", "ด้านล่าง", 0, -20], ["front", "ด้านหน้า", 40, 10]];
  const aposOf = (a) => (APOS.find((p) => p[2] === (a.fo || 0) && p[3] === (a.fu || 0) && !a.fr) || [""])[0];

  let want = "";   // ชุดที่เซิร์ฟเพิ่งบันทึก (รายการใหม่มาถึงทีหลังเหตุการณ์)
  let q = "", sel = "", draft = null, isNew = false, dirty = false, audio = null;
  const sets = () => (X() && X().sets) || [];

  // ---------------- ตัวช่วย ----------------
  const opt = (v, t, s) => `<option value="${esc(v)}" ${v === s ? "selected" : ""}>${esc(t)}</option>`;
  const pathOpts = (list, sel0, none) => {
    const known = !sel0 || list.some((x) => x.path === sel0);
    const cats = [...new Set(list.map((x) => x.cat || ""))];
    const one = (x) => opt(x.path, x.name, sel0);
    return `<option value="">${esc(none)}</option>${known ? "" : opt(sel0, `(เดิม) ${shortName(sel0)}`, sel0)}${cats.length > 1 ? cats.map((c) => `<optgroup label="${esc(c || "อื่น ๆ")}">${list.filter((x) => (x.cat || "") === c).map(one).join("")}</optgroup>`).join("") : list.map(one).join("")}`;
  };
  const sel1 = (attr, list, cur) => `<select ${attr}>${list.map(([v, t]) => opt(v, t, cur)).join("")}</select>`;
  const num = (attr, v, lo, hi, step) => `<input type="number" class="fxs-num" ${attr} value="${esc(v)}" min="${lo}" max="${hi}" step="${step || 0.1}">`;
  const partLen = (x) => (x.t === "hold" ? x.sec * (x.clip ? x.loop : 1) : x.t === "snd" ? (x.to > x.from ? x.to - x.from : 1.5) : x.t === "st" ? (x.k === "blur" || x.k === "shake" ? Number(x.v) || 1 : 1) : x.sec || 1);
  const setLen = (s) => { const m = s.parts.filter((x) => x.t !== "st"); return (m.length ? m : s.parts).reduce((a, x) => Math.max(a, x.d + partLen(x)), 0); };
  const nameIn = (list, p) => { const e = (list || []).find((y) => y.path === p); return e ? e.name : shortName(p); };
  /** สรุปส่วนของชุดในรายการซ้าย เช่น "คัพเค้ก · เสียง · เอฟเฟกต์" */
  function summary(s) {
    const out = [];
    for (const x of s.parts) { const t = x.t === "hold" ? (x.prop ? nameIn(X().props, x.prop) : x.clip ? "ท่า" : "") : PART[x.t][1]; if (t && !out.includes(t)) out.push(t); }
    return out.length > 4 ? `${out.slice(0, 4).join(" · ")} +${out.length - 4}` : out.join(" · ") || "ยังไม่มีส่วน";
  }
  const usedAt = (id) => [...new Set(((X() && X().used) || {})[id] || [])];
  const isGame = (f) => /^wwise:/.test(String(f || ""));
  // v3.4.0 แถบเล่นเสียง: ไฟล์ = เห็นความยาวจริง ⏸ หยุดชั่วคราวได้ · เสียงของเกม = นับเวลาที่เล่น (เกมไม่บอกความยาว) ⏹ หยุดได้ และบอกถ้าเกมไม่ยอมเล่น
  let pl = null, plT = null;
  const mmss = (t) => { t = Math.max(0, Math.floor(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  function plBox() {
    let el = document.getElementById("fx-player");
    const host = document.getElementById("content") || document.body;
    if (!el || el.parentNode !== host) { if (el) el.remove(); el = document.createElement("div"); el.id = "fx-player"; el.className = "fx-player"; host.appendChild(el); }
    return el;
  }
  function plDraw() {
    const el = plBox(); if (!pl) { el.style.display = "none"; el.innerHTML = ""; return; }
    el.style.display = "";
    let t = 0, len = 0, st = "", cls = "";
    if (pl.game) {
      t = pl.start ? (Date.now() - pl.start) / 1000 : 0; len = pl.max || 30;
      if (pl.ok === null) st = "กำลังสั่งเกม…";
      else if (pl.ok === false) { st = `❌ ${pl.why || "เกมไม่เล่นเสียงนี้"}`; cls = " bad"; }
      else if (pl.done) st = "จบแล้ว (ถ้าไม่ได้ยิน อาจเป็นเสียงที่ใช้ไม่ได้)";
      else st = `🔴 กำลังเล่นในเกม · เกมไม่บอกความยาว หยุดเองที่ ${mmss(len)}`;
    } else if (pl.a) {
      t = pl.a.currentTime || 0; len = isFinite(pl.a.duration) ? pl.a.duration : 0;
      st = pl.err ? "❌ เล่นไฟล์นี้ไม่ได้" : pl.a.ended ? "จบแล้ว" : pl.a.paused ? "⏸ หยุดชั่วคราว" : "🔴 กำลังเล่น"; if (pl.err) cls = " bad";
    }
    const pct = len ? Math.min(100, (t / len) * 100) : 0, live = pl.game ? pl.ok && !pl.done : pl.a && !pl.a.ended && !pl.err;
    el.className = "fx-player" + cls;
    el.innerHTML = `<div class="fxp-top"><b title="${esc(pl.name)}">${esc(pl.name)}</b><span class="fxp-t">${mmss(t)}${len && !pl.game ? ` / ${mmss(len)}` : ""}</span></div>
      <div class="fxp-bar"><i style="width:${pct.toFixed(1)}%"></i></div>
      <div class="fxp-st">${esc(st)}</div>
      <div class="fxs-line">${!pl.game && pl.a && !pl.err ? `<button class="btn alt mini" data-fxp-pause="1">${pl.a.paused || pl.a.ended ? "▶" : "⏸"}</button>` : ""}
        ${live ? `<button class="btn alt mini" data-fxp-stop="1" title="หยุด">⏹ หยุด</button>` : ""}
        ${pl.game && (pl.ok === false || pl.done) ? `<button class="btn alt mini" data-fxp-again="1">▶ อีกครั้ง</button>${/ไม่รู้จัก/.test(pl.why || "") ? "" : `<button class="btn alt mini" data-fxp-hide="1" title="ซ่อนจากรายชื่อเสียงของเกม">🚫 ซ่อนเสียงนี้</button>`}` : ""}
        <button class="btn alt mini" data-fxp-close="1" title="ปิดแถบ">✕</button></div>`;
  }
  function plTick() { clearInterval(plT); plT = setInterval(() => { if (!pl) { clearInterval(plT); return; } if (pl.game && pl.ok && !pl.done && (Date.now() - pl.start) / 1000 >= (pl.max || 30)) pl.done = true; plDraw(); if (pl.game ? pl.ok === false || pl.done : !pl.a || pl.a.ended || pl.err) clearInterval(plT); }, 250); }
  function plStop(send) { if (!pl) return; if (pl.a) { try { pl.a.pause(); } catch { /* ไม่เป็นไร */ } } if (pl.game && send && pl.ok && !pl.done) FX.act("gsndStop", {}); }
  function hearGame(ev) { plStop(false); if (audio) { try { audio.pause(); } catch { /* ไม่เป็นไร */ } } pl = { game: true, ev, name: ev, ok: null, start: 0, max: 30 }; plDraw(); FX.act("gsndHear", { ev }); }
  function hear(file, vol, from) {
    if (isGame(file)) { hearGame(file.slice(6)); return; }
    plStop(true);
    try { if (audio) audio.pause(); audio = new Audio(SOUND_BASE + file); audio.volume = Math.max(0, Math.min(1, vol / 100)); if (from) audio.currentTime = from;
      pl = { game: false, name: file, a: audio, err: false }; audio.onerror = () => { if (pl && pl.a === audio) { pl.err = true; plDraw(); } };
      const p = audio.play(); if (p && p.catch) p.catch(() => { if (pl && pl.a === audio) { pl.err = true; plDraw(); } }); } catch { /* ไม่เป็นไร */ }
    plDraw(); plTick();
  }
  function ensureDraft() {
    const list = sets();
    if (want && list.some((s) => s.id === want)) { openSet(want); want = ""; }
    if (isNew && draft) return draft;
    const c = list.find((s) => s.id === sel) || list[0] || null;
    if (!c) { draft = null; sel = ""; dirty = false; return null; }
    if (!draft || draft.id !== c.id) { sel = c.id; draft = clone(c); dirty = false; }
    else if (!dirty) draft = clone(c);
    return draft;
  }

  // ---------------- ส่วนต่างๆ ----------------
  function body(x, i) {
    const D = X(), f = (k) => `data-fx-f="${i}:${k}"`;
    if (x.t === "hold") {
      const e = D.props.find((y) => y.path === x.prop), own = x.own || x.hand || (x.scale && x.scale !== 1);
      const note = x.prop ? (own ? `<span class="fxs-note">ชุดนี้ยังใช้มือ/ตำแหน่งที่ตั้งไว้แบบเก่า <button class="btn alt mini" data-fx-uselib="${i}">ใช้ตามหน้าไอเท็ม</button></span>`
        : `<span class="fxs-note">ตำแหน่งและมือ มาจากหน้าไอเท็ม${!x.clip && !(e && e.pose) ? " · ของชิ้นนี้ยังไม่ได้บันทึกท่าไว้" : ""}</span>`) : "";
      return `<select ${f("prop")} data-search="1" title="ของในมือ">${pathOpts(D.props, x.prop, "(ไม่ถือของ)")}</select>
        <select ${f("clip")} data-search="1" title="ท่า">${pathOpts(D.anims, x.clip, x.prop ? "ท่า: ตามที่บันทึกไว้กับของ" : "(เลือกท่า)")}</select>
        <span class="fxs-f">นาน ${num(f("sec"), x.sec, 0.2, 60)} วิ</span>${x.clip ? `<span class="fxs-f">เล่น ${num(f("loop"), x.loop, 1, 5, 1)} รอบ</span>` : ""}${note}`;
    }
    if (x.t === "snd") return `<select ${f("file")} data-search="1"><option value="">(เลือกเสียง)</option>${D.sounds.map((s) => opt(s.file, s.name, x.file)).join("")}</select>
        <span class="fxs-f">ดัง ${num(f("vol"), x.vol, 0, 100, 5)} %</span><button class="btn alt mini" data-fx-hear="${i}" title="ฟังในเมนู" ${x.file ? "" : "disabled"}>▶</button>
        ${sel1(f("hear"), [["me", "ได้ยินเฉพาะคนที่ทำ"], ["near", "คนรอบข้างได้ยินด้วย"]], x.hear)}${x.hear === "near" ? `<span class="fxs-f">ระยะ ${num(f("range"), x.range, 1, 100, 1)} ม.</span>` : ""}
        ${isGame(x.file) ? `<span class="fxs-f" title="0 = เล่นจนจบเอง">🎮 เสียงของเกม ปรับดังไม่ได้ · หยุดที่วินาที ${num(f("to"), x.to, 0, 60)}</span>` : `<span class="fxs-f" title="0 ถึง 0 = ทั้งไฟล์">ตัดช่วงวินาทีที่ ${num(f("from"), x.from, 0, 60)} ถึง ${num(f("to"), x.to, 0, 60)}</span>`}`;
    if (x.t === "fx") return `<select ${f("path")} data-search="1">${pathOpts(D.fx, x.path, D.fxOn ? "(เลือกเอฟเฟกต์)" : "(เกมยังไม่บอกรายการเอฟเฟกต์)")}</select>${sel1(f("where"), WHERE, x.where)}
        <span class="fxs-f">ขนาด ${num(f("scale"), x.scale, 0.1, 5)} เท่า</span><span class="fxs-f">นาน ${num(f("sec"), x.sec, 0.3, 75)} วิ</span>`;
    if (x.t === "obj") {
      const bp = /\/BP_[^/]*$|_C$/.test(x.model || "");
      return `<button class="btn alt" data-fx-pick="${i}">${x.model ? esc(modelName(x.model)) : "เลือกของ"}</button>${sel1(f("where"), WHERE, x.where)}${sel1(f("move"), MOVES, x.move)}
        <span class="fxs-f">ขนาด ${num(f("scale"), x.scale, 0.05, 10, 0.05)} เท่า</span><span class="fxs-f">นาน ${num(f("sec"), x.sec, 0.3, 60)} วิ</span>
        ${bp ? `<span class="fxs-note">ของชนิด Blueprint บางชิ้นไม่ขึ้นในเกม กดลองก่อน</span>` : ""}${D.woOn === false ? `<span class="fxs-note">เกมยังวางของไม่ได้ ของโผล่จะไม่ขึ้น</span>` : ""}${attRows(x, i)}${pick && pick.i === i ? pickerBox() : ""}`;
    }
    const val = x.k === "msg" ? `<input class="fxs-wide" ${f("v")} value="${esc(x.v)}" maxlength="80" placeholder="เช่น หูอื้อ! แมนเดรกกรีดร้องใส่หู">`
      : x.k === "anim" ? `<select ${f("v")} data-search="1"><option value="">(เลือกชุด)</option>${sets().filter((s) => s.id !== (draft || {}).id).map((s) => opt(s.id, s.name, x.v)).join("")}</select>`
      : `<span class="fxs-f">${num(f("v"), x.v, 0, x.k === "hp" ? 1000 : 15, x.k === "hp" ? 1 : 0.1)} ${(ST.find((s) => s[0] === x.k) || ST[0])[2]}</span>`;
    return `${sel1(f("k"), ST, x.k)}${val}`;
  }
  // ของที่ติดไปกับของโผล่ (เอฟเฟกต์ / เสียง สูงสุด 3)
  function attRows(x, i) {
    const D = X(), att = x.att || [], a = (j, k) => `data-fx-a="${i}:${j}:${k}"`;
    return `<div class="fxs-atts">${att.map((t, j) => `<div class="fxs-att"><span>ติดไปด้วย: ${t.t === "snd" ? "🔊" : "✨"}</span>${t.t === "snd"
      ? `<select ${a(j, "file")} data-search="1"><option value="">(เลือกเสียง)</option>${D.sounds.map((s) => opt(s.file, s.name, t.file)).join("")}</select><span class="fxs-f">ดัง ${num(a(j, "vol"), t.vol, 0, 100, 5)} %</span>`
      : `<select ${a(j, "path")} data-search="1">${pathOpts(D.fx, t.path, "(เลือกเอฟเฟกต์)")}</select><select ${a(j, "pos")}>${aposOf(t) ? "" : `<option value="" selected>ปรับเองในเกม</option>`}${APOS.map(([v, n]) => opt(v, n, aposOf(t))).join("")}</select><span class="fxs-f">ขนาด ${num(a(j, "scale"), t.scale, 0.1, 5)} เท่า</span>`}
      <span class="fxs-f">หลังโผล่ ${num(a(j, "d"), t.d, 0, 60)} วิ</span><button class="fxs-x" data-fx-arm="${i}:${j}" title="เอาออก">✕</button></div>`).join("")}
      ${att.length < 3 ? `<div class="fxs-att"><button class="btn alt mini" data-fx-aadd="${i}:fx">ติดเอฟเฟกต์ไปกับของ</button><button class="btn alt mini" data-fx-aadd="${i}:snd">ติดเสียงไปกับของ</button></div>` : ""}</div>`;
  }

  // ---------------- ตัวเลือกของโผล่ (รายชื่อโมเดล/Blueprint ทั้งเกม จากไฟล์ของ Portkey_Props) ----------------
  const CAT_BASE = "/Portkey_Props/ui/catalog/";
  const PICK_MAX = 120;
  let pick = null;   // { i, src: "sm" | "bp", q, path }
  const models = { sm: null, bp: null }, mLoading = {};
  const niceName = (f) => f.replace(/^(SM|BP)_/, "").replace(/_/g, " ").trim();
  function modelName(p) {
    for (const k of ["sm", "bp"]) { const e = (models[k] || []).find((y) => y.p === p); if (e) return e.n; }
    return niceName(shortName(p).replace(/_C$/, ""));
  }
  function loadScript(src) { return new Promise((ok) => { const sc = document.createElement("script"); sc.src = src; sc.onload = () => ok(true); sc.onerror = () => ok(false); document.head.appendChild(sc); }); }
  function loadModels(src) {
    if (models[src]) return Promise.resolve(models[src]);
    if (mLoading[src]) return mLoading[src];
    mLoading[src] = (async () => {
      if (!window.PKPropsIndex && !(await loadScript(CAT_BASE + "index.js"))) { models[src] = []; return []; }
      const cats = ((window.PKPropsIndex || {}).cats || []).filter((c) => (src === "bp" ? c.bp : !c.bp));
      await Promise.all(cats.map((c) => ((window.PKPropsCat || {})[c.id] ? true : loadScript(CAT_BASE + c.file))));
      const out = [];
      for (const c of cats) {
        const raw = (window.PKPropsCat || {})[c.id]; if (!raw) continue;
        if (Array.isArray(raw)) { for (const x of raw) if (x && x.p) out.push({ p: x.p, n: x.n || niceName(shortName(x.p)), d: c.th }); continue; }
        for (const [di, f] of raw.items) { const dir = raw.dirs[di]; out.push({ p: `/Game/${dir}/${f}.${f}${c.bp ? "_C" : ""}`, n: niceName(f), d: `${c.th} · ${dir.split("/").slice(1, 3).join(" / ")}` }); }
      }
      // v3.8.0 🧩 Blueprint เพิ่มจากรายชื่อไฟล์เกม (FModel) ที่ Portkey_Props ยังไม่มี
      if (src === "bp" && (window.PKFxBpExtra || (await loadScript("/Portkey_Effects/ui/bp-extra.js")))) {
        const X = window.PKFxBpExtra || { dirs: [], items: [] };
        for (const [di, f] of X.items) { const dir = X.dirs[di]; out.push({ p: `/Game/${dir}/${f}.${f}_C`, n: niceName(f), d: `${BPX} · ${dir.split("/").slice(0, 2).join(" / ")}` }); }
      }
      const seen = new Set();
      models[src] = out.filter((x) => (seen.has(x.p) ? false : seen.add(x.p)));
      return models[src];
    })();
    return mLoading[src];
  }
  // v3.8.0 กลุ่ม (ปุ่มหมวด) · 🚫 ซ่อน Blueprint ที่ใช้ไม่ได้
  const BPX = "🧩 BP จาก FModel", grpOf = (e) => String(e.d || "").split(" · ").slice(0, e.d && e.d.startsWith("⚠️") ? 2 : 1).join(" · ");
  const bpHid = () => new Set(X().bpHide || []);
  const pickHits = (list) => { const qq = norm(pick.q).trim().split(/\s+/).filter(Boolean), hid = pick.src === "bp" ? bpHid() : null;
    return (list || []).filter((e) => (!hid || !hid.has(e.p)) && (!pick.cat || grpOf(e) === pick.cat) && qq.every((w) => norm(e.n).includes(w) || norm(e.p).includes(w))); };
  function pickCats(list) {
    if (!list || !list.length) return "";
    const n = new Map(), hid = pick.src === "bp" ? bpHid() : new Set(); for (const e of list) if (!hid.has(e.p)) { const g = grpOf(e); n.set(g, (n.get(g) || 0) + 1); }
    return `<div class="fxs-line fxp-cats"><button class="btn ${!pick.cat ? "p" : "alt"} mini" data-fx-pcat="">ทั้งหมด</button>${[...n].map(([g, c]) => `<button class="btn ${pick.cat === g ? "p" : "alt"} mini" data-fx-pcat="${esc(g)}">${esc(g.replace(/^⚠️ BP ทดลอง · /, ""))} ${c}</button>`).join("")}${hid.size ? `<button class="btn alt mini" data-fx-punhide="1">คืนที่ซ่อนไว้ ${hid.size}</button>` : ""}</div>`;
  }
  function pickerBox() {
    const list = models[pick.src];
    if (!list) loadModels(pick.src).then(render);
    return `<div class="fxs-pick"><div class="fxs-line"><button class="btn ${pick.src === "sm" ? "p" : "alt"} mini" data-fx-psrc="sm">โมเดล</button><button class="btn ${pick.src === "bp" ? "p" : "alt"} mini" data-fx-psrc="bp">Blueprint (ทดลอง)</button>
        <input id="fx-pq" placeholder="ค้นชื่อ เช่น watering can, cauldron" value="${esc(pick.q)}" autocomplete="off"><button class="btn alt mini" data-fx-pickx="1">ปิด</button></div>
      ${pickCats(list)}<div id="fx-pres">${pickResults(list, (draft.parts[pick.i] || {}).model)}</div>
      <div class="fxs-line"><input id="fx-ppath" placeholder="หรือวางที่อยู่ไฟล์เอง: /Game/.../SM_Name.SM_Name" value="${esc(pick.path || "")}"><button class="btn alt mini" data-fx-ppath="1">ใช้ที่อยู่นี้</button></div></div>`;
  }
  function pickResults(list, cur) {
    if (!list) return `<div class="muted">กำลังโหลดรายชื่อ…</div>`;
    if (!list.length) return `<div class="muted">โหลดรายชื่อของไม่ได้ (ต้องมี Portkey_Props) · วางที่อยู่ไฟล์เองด้านล่างได้</div>`;
    const hit = pickHits(list);
    return `<div class="muted">พบ ${hit.length}${hit.length > PICK_MAX ? ` · แสดง ${PICK_MAX} อันแรก` : ""}</div>
      <div class="fxl-list">${hit.slice(0, PICK_MAX).map((e) => `<div class="fxp-r"><button type="button" class="fxl-row ${e.p === cur ? "on" : ""}" data-fx-pk="${esc(e.p)}"><div class="fxl-name"><b>${esc(e.n)}</b><small>${esc(e.d || "")} · ${esc(shortName(e.p))}</small></div></button>${pick.src === "bp" ? `<button type="button" class="btn alt mini" data-fx-phide="${esc(e.p)}" title="ซ่อนออกจากรายชื่อ (ใช้ไม่ได้)">🚫</button>` : ""}</div>`).join("") || `<div class="muted">ไม่เจอที่ค้น</div>`}</div>`;
  }

  // ---------------- หน้าชุด ----------------
  const shownSets = () => { const ql = norm(q).trim(); return sets().filter((s) => !ql || norm(s.name).includes(ql) || norm(summary(s)).includes(ql)); };
  function listHtml() {
    const shown = shownSets();
    return shown.map((s) => { const u = usedAt(s.id); return `<button type="button" class="fxs-it ${!isNew && s.id === sel ? "on" : ""}" data-fx-sel="${esc(s.id)}"><b>${esc(s.name)}</b><small>${esc(summary(s))} · ${r1(setLen(s))} วิ</small><small>${u.length ? `ใช้ที่: ${esc(u[0])}${u.length > 1 ? ` +${u.length - 1}` : ""}` : "ยังไม่ได้ใช้"}</small></button>`; }).join("")
      || `<div class="muted">${sets().length ? "ไม่เจอชุดที่ค้น" : "ยังไม่มีชุด"}</div>`;
  }
  function setsPage() {
    if (!X()) return `<div class="muted">กำลังโหลด…</div>`;
    const d = ensureDraft();
    const left = `<div class="fxs-card"><input id="fx-q" placeholder="ค้นชื่อชุด" value="${esc(q)}" autocomplete="off"><div class="fxs-list" id="fx-list">${listHtml()}</div><button class="btn p" data-fx-new="1">สร้างชุดใหม่</button></div>`;
    if (!d) return `<div class="fxs"><div class="fxs-g">${left}<div class="fxs-card muted">ชุดรวมท่า ของในมือ เสียง และเอฟเฟกต์ไว้ด้วยกัน แล้วเลือกใช้กับไอเท็ม ฟาร์ม หรือแล็บตกปลาได้</div></div></div>`;
    const u = isNew ? [] : usedAt(d.id), full = d.parts.length >= MAX_PARTS;
    const rows = d.parts.map((x, i) => `<div class="fxs-row"><div class="fxs-k">${PART[x.t][0]} ${PART[x.t][1]}</div><div class="fxs-b">${body(x, i)}</div><div class="fxs-t">${num(`data-fx-f="${i}:d"`, x.d, 0, 600)} วิ</div><button class="fxs-x" data-fx-rm="${i}" title="เอาส่วนนี้ออก">✕</button></div>`).join("");
    const st = d.parts.some((x) => x.t === "st") ? `<div class="fxs-add"><span class="muted">สถานะเกิดหลังงานจบ:</span><span class="fxs-f">โอกาส ${num(`data-fx-s="chance"`, d.chance, 0, 100, 1)} %</span>
        ${sel1(`data-fx-s="noDie"`, [["1", "เลือดไม่ต่ำกว่า 1"], ["0", "ตายได้"]], d.noDie ? "1" : "0")}
        <span class="fxs-f">ไม่โดนถ้ามี <select data-fx-s="guard" data-search="1"><option value="">(ไม่มีของกัน)</option>${(X().items || []).map((t) => opt(t.id, t.label, d.guard)).join("")}</select></span></div>` : "";
    return `<div class="fxs"><div class="fxs-g">${left}<div class="fxs-card">
      <div class="fxs-line"><input class="fxs-name" data-fx-s="name" value="${esc(d.name)}" maxlength="40" aria-label="ชื่อชุด">${isNew ? "" : `<button class="btn alt" data-fx-copy="1">ทำสำเนา</button><button class="btn bad" data-fx-del="1">ลบ</button>`}</div>
      <div class="muted">${u.length ? `ใช้ที่: ${esc(u.join(", "))} · แก้ตรงนี้ครั้งเดียว เปลี่ยนทุกที่ที่ใช้` : "ยังไม่มีที่ไหนใช้ชุดนี้"}</div>
      <div><div class="fxs-row fxs-h"><span>ส่วน</span><span></span><span>เริ่มที่</span><span></span></div>${rows || `<div class="fxs-row"><span class="muted fxs-all">ชุดนี้ยังว่าง กดเพิ่มส่วนด้านล่าง</span></div>`}</div>
      <div class="fxs-add"><span class="muted">เพิ่มส่วน:</span>${Object.entries(PART).map(([k, [, n]]) => `<button class="btn alt" data-fx-add="${k}" ${full ? "disabled" : ""}>${n}</button>`).join("")}</div>${st}
      <div class="fxs-foot"><span class="muted">ยาว <span id="fx-len">${r1(setLen(d))}</span> วิ<span id="fx-dirty">${dirty ? " · ยังไม่บันทึก" : ""}</span></span><span class="fxs-line"><button class="btn alt" data-fx-try="1">▶ ลองกับตัวเอง</button><button class="btn alt" data-fx-game="1">ปรับในเกม</button>${dirty && !isNew ? `<button class="btn alt" data-fx-reset="1">ยกเลิกที่แก้</button>` : ""}<button class="btn p" data-fx-save="1">บันทึก</button></span></div>
    </div></div></div>`;
  }

  // ---------------- การกด ----------------
  const touch = () => { dirty = true; const a = document.getElementById("fx-dirty"), b = document.getElementById("fx-len"); if (a) a.textContent = " · ยังไม่บันทึก"; if (b && draft) b.textContent = r1(setLen(draft)); };
  const leave = async () => !dirty || (await A.a.confirm(`ทิ้งที่แก้ไว้ของชุด "${draft ? draft.name : ""}"?`));
  const openSet = (id) => { sel = id; draft = null; isNew = false; dirty = false; pick = null; };
  async function onClick(e, b, d) {
    if (d.fxpStop) { plStop(true); if (pl && pl.game) pl.done = true; plDraw(); return true; }
    if (d.fxpPause) { if (pl && pl.a) { if (pl.a.paused || pl.a.ended) { const p = pl.a.play(); if (p && p.catch) p.catch(() => {}); plTick(); } else pl.a.pause(); } plDraw(); return true; }
    if (d.fxpClose) { plStop(true); pl = null; plDraw(); return true; }
    if (d.fxpAgain) { if (pl && pl.game) hearGame(pl.ev); return true; }
    if (d.fxpHide) { if (pl && pl.game) { FX.act("gsndHide", { ev: pl.ev }); const ev = pl.ev; pl = null; plDraw(); if (gres) { gres.rows = gres.rows.filter((r) => r.e !== ev); gres.found = Math.max(0, gres.found - 1); gres.hidden = (gres.hidden || 0) + 1; const box = document.getElementById("fxg-res"); if (box) box.innerHTML = gResults(); } } return true; }
    if (d.fxgUnhide) { if (await A.a.confirm(`คืนเสียงที่ซ่อนไว้ทั้งหมด ${gres ? gres.hidden : ""} เสียง?`)) { FX.act("gsndHide", { all: true }); setTimeout(gFind, 300); } return true; }
    if (d.fxslotHear) {
      const [res, k] = d.fxslotHear.split("|"), r = (X().slots || []).find((y) => y.res === res), x = r && r.list.find((y) => y.k === k);
      if (x) { if (x.v) hear(x.v, 80); else if (/^\/[A-Za-z0-9_-]+\/ui\//.test(x.def || "")) { plStop(true); try { if (audio) audio.pause(); audio = new Audio(x.def); audio.volume = 0.8; pl = { game: false, name: x.def.split("/").pop(), a: audio, err: false }; const pp = audio.play(); if (pp && pp.catch) pp.catch(() => { pl.err = true; plDraw(); }); } catch { /* ไม่เป็นไร */ } plDraw(); plTick(); } }
      return true;
    }
    if (d.fxlCat !== undefined) { libCat = d.fxlCat; render(); return true; }
    if (d.fxlHear) { hear(d.fxlHear, 70); return true; }
    if (d.fxlMode) { sndMode = d.fxlMode; if (sndMode === "game" && !gres) gFind(); render(); return true; }
    if (d.fxlUpgo) { upload(); return true; }
    if (d.fxlGtry || d.fxlGadd) {
      const ev = (document.getElementById("fxl-gev") || {}).value || "", th = (document.getElementById("fxl-gth") || {}).value || "";
      if (!/^[A-Za-z0-9_]{1,120}$/.test(ev.trim())) { A.a.toast("พิมพ์ชื่อเสียงของเกม (ตัวอังกฤษ ตัวเลข _)", false); return true; }
      if (d.fxlGtry) hearGame(ev.trim()); else FX.act("gsndAdd", { ev: ev.trim(), name: th }); return true;
    }
    if (d.fxlFdel) { if (await A.a.confirm(`ลบไฟล์เสียง "${d.fxlFdel}" ออกจากเซิร์ฟ?`)) FX.act("sndDel", { file: d.fxlFdel }); return true; }
    if (d.fxlGdel) { if (await A.a.confirm(`เอา "${d.fxlGdel}" ออกจากคลังเสียง?`)) FX.act("gsndDel", { ev: d.fxlGdel }); return true; }
    if (d.fxgTop !== undefined) { gq.top = d.fxgTop; gFind(); return true; }
    if (d.fxgHear) { hearGame(d.fxgHear); return true; }
    if (d.fxgAdd) {
      const el = document.querySelector(`[data-fxg-name="${d.fxgAdd}"]`);
      FX.act("gsndAdd", { ev: d.fxgAdd, name: el ? el.value : "" });
      const r = gres && gres.rows.find((x) => x.e === d.fxgAdd); if (r) { r.in = true; const box = document.getElementById("fxg-res"); if (box) box.innerHTML = gResults(); }
      return true;
    }
    if (!Object.keys(d).some((k) => k.startsWith("fx")) || !X()) return false;
    if (d.fxSel) { if (d.fxSel === sel && !isNew) return true; if (await leave()) { openSet(d.fxSel); render(); } return true; }
    if (d.fxNew) { if (await leave()) { draft = { id: "", name: "ชุดใหม่", parts: [], chance: 100, noDie: true, guard: "" }; isNew = true; dirty = true; pick = null; render(); } return true; }
    if (!draft) return true;
    const part = (v) => draft.parts[Number(v)];
    const payload = () => ({ id: isNew ? "" : draft.id, set: clone(draft) });
    if (d.fxAdd) { if (draft.parts.length < MAX_PARTS && DEF[d.fxAdd]) { draft.parts.push(DEF[d.fxAdd]()); dirty = true; render(); } return true; }
    if (d.fxRm !== undefined) { draft.parts.splice(Number(d.fxRm), 1); pick = null; dirty = true; render(); return true; }
    if (d.fxUselib !== undefined) { const x = part(d.fxUselib); if (x) { for (const k of ["own", "ox", "oy", "rp", "ry", "hand", "scale"]) delete x[k]; dirty = true; render(); } return true; }
    if (d.fxHear !== undefined) { const x = part(d.fxHear); if (x && x.file) hear(x.file, x.vol, x.from); return true; }
    if (d.fxPick !== undefined) { const i = Number(d.fxPick), x = part(i); pick = !x || (pick && pick.i === i) ? null : { i, src: /\/BP_[^/]*$|_C$/.test(x.model || "") ? "bp" : "sm", q: "", path: x.model || "" }; render(); return true; }
    if (d.fxPickx) { pick = null; render(); return true; }
    if (d.fxPsrc && pick) { pick.src = d.fxPsrc; pick.cat = ""; render(); return true; }
    if (d.fxPcat !== undefined && pick) { pick.cat = d.fxPcat; render(); return true; }   // v3.8.0
    if (d.fxPhide && pick) { const S = X(); S.bpHide = [...(S.bpHide || []), d.fxPhide]; FX.act("bpHide", { p: d.fxPhide }); render(); return true; }
    if (d.fxPunhide && pick) { if (await A.a.confirm(`คืน Blueprint ที่ซ่อนไว้ทั้งหมด ${(X().bpHide || []).length} ชิ้น?`)) { X().bpHide = []; FX.act("bpHide", { all: true }); render(); } return true; }
    if ((d.fxPk || d.fxPpath) && pick) {
      const v = d.fxPk || String(pick.path || "").trim();
      if (!/^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(v)) { A.a.toast("ที่อยู่ต้องขึ้นต้นด้วย /Game/", false); return true; }
      const x = part(pick.i); if (x) { x.model = v; dirty = true; } pick = null; render(); return true;
    }
    if (d.fxAadd) {
      const [i, t] = d.fxAadd.split(":"), x = part(i); if (!x) return true;
      x.att = x.att || []; if (x.att.length < 3) { x.att.push(t === "snd" ? { t: "snd", file: "", vol: 70, d: 0 } : { t: "fx", path: "", scale: 1, fo: 0, fr: 0, fu: 0, yaw: 0, pitch: 0, d: 0 }); dirty = true; render(); }
      return true;
    }
    if (d.fxArm) { const [i, j] = d.fxArm.split(":").map(Number), x = part(i); if (x && x.att) { x.att.splice(j, 1); dirty = true; render(); } return true; }
    if (d.fxGame) { FX.act("editStart", payload()); return true; }
    if (d.fxTry) {
      const sec = Math.max(2, Math.min(60, Math.ceil(setLen(draft)) + (draft.parts.some((x) => x.t === "st") ? 4 : 1)));
      A.a.miniPlay({ seconds: sec, title: "▶ ลองชุดบนตัวคุณ", label: draft.name, onStop: () => FX.act("stopTry") });
      FX.act("setTry", { set: clone(draft) }); return true;
    }
    if (d.fxReset) { draft = null; dirty = false; pick = null; render(); return true; }
    if (d.fxSave) { FX.act("setSave", payload()); return true; }
    if (d.fxCopy) { if (await leave()) FX.act("setCopy", { id: draft.id }); return true; }
    if (d.fxDel) {
      const n = usedAt(draft.id).length;
      if (await A.a.confirm(`ลบชุด "${draft.name}"?${n ? ` ตอนนี้ใช้อยู่ ${n} ที่ ที่เหล่านั้นจะไม่เล่นอะไร` : ""}`)) { FX.act("setDelete", { id: draft.id }); openSet(""); }
      return true;
    }
    return true;
  }
  const TEXT = new Set(["clip", "prop", "file", "path", "where", "k", "move", "hear"]);
  /** ใส่ค่าจากช่องลงชุดที่กำลังแก้ · คืน true ถ้าต้องวาดใหม่ */
  function setVal(el) {
    const ds = el.dataset || {}; if (!draft) return false;
    if (ds.fxF) {
      const [i, k] = ds.fxF.split(":"), x = draft.parts[Number(i)]; if (!x) return false;
      const text = TEXT.has(k) || (k === "v" && (x.k === "msg" || x.k === "anim"));
      x[k] = text ? el.value : Number(el.value) || 0;
      if (k === "k") x.v = x.k === "hp" ? 10 : x.k === "msg" || x.k === "anim" ? "" : 2;
      if (k === "move") x.amt = (MOVES.find((m) => m[0] === el.value) || MOVES[0])[2];
      if (k === "prop") for (const o of ["own", "ox", "oy", "rp", "ry", "hand", "scale"]) delete x[o];   // ของชิ้นใหม่ = ใช้ค่าจากหน้าไอเท็ม
      touch(); return el.tagName === "SELECT";
    }
    if (ds.fxA) {
      const [i, j, k] = ds.fxA.split(":"), a = ((draft.parts[Number(i)] || {}).att || [])[Number(j)]; if (!a) return false;
      if (k === "pos") { const p = APOS.find((y) => y[0] === el.value); if (p) Object.assign(a, { fo: p[2], fr: 0, fu: p[3] }); } else a[k] = k === "file" || k === "path" ? el.value : Number(el.value) || 0;
      touch(); return el.tagName === "SELECT";
    }
    if (ds.fxS) { draft[ds.fxS] = ds.fxS === "chance" ? Number(el.value) || 0 : ds.fxS === "noDie" ? el.value === "1" : el.value; touch(); return el.tagName === "SELECT"; }
    return false;
  }
  function onInput(e) {
    const el = e.target;
    if (el.id === "fxg-q") { gq.q = el.value; clearTimeout(gT); gT = setTimeout(gFind, 300); return; }
    if (el.id === "fxl-q") { libQ[el.dataset.fxlK] = el.value; const r = document.getElementById("fxl-res"); if (r) r.innerHTML = libResults(el.dataset.fxlK); return; }
    if (el.id === "fx-q") { q = el.value; const r = document.getElementById("fx-list"); if (r) r.innerHTML = listHtml(); return; }
    if (el.id === "fx-pq" && pick && draft) { pick.q = el.value; const r = document.getElementById("fx-pres"); if (r) r.innerHTML = pickResults(models[pick.src], (draft.parts[pick.i] || {}).model); return; }
    if (el.id === "fx-ppath" && pick) { pick.path = el.value; return; }
    if (el.tagName !== "SELECT") setVal(el);
  }
  function onChange(e) {
    const sl = e.target.dataset && e.target.dataset.fxslot;
    if (sl !== undefined) { const [res, k] = sl.split("|"); FX.act("slotSet", { res, k, v: e.target.value }); return; }
    const fn = e.target.dataset && e.target.dataset.fxlFname;
    if (fn !== undefined) { FX.act("sndName", { file: fn, name: e.target.value }); return; }
    const gn = e.target.dataset && e.target.dataset.fxlGname;
    if (gn !== undefined) { FX.act("gsndAdd", { ev: gn, name: e.target.value }); return; }
    if (setVal(e.target)) render();
  }
  FX.onEvent((name, d) => {
    if (name === "fx.saved" && d) { dirty = false; isNew = false; want = d.id; }
    if (name === "fx.gplay" && d && pl && pl.game && String(pl.ev).toLowerCase() === String(d.ev).toLowerCase()) { pl.ev = d.ev; pl.name = d.ev; pl.ok = !!d.ok; pl.why = d.why || ""; pl.max = d.max || 30; pl.start = Date.now(); plDraw(); plTick(); }
    if (name === "fx.gsnd" && d) { gres = d; const box = document.getElementById("fxg-res"); if (box) box.innerHTML = gResults(); else render(); }
  });

  // ---------------- ค้นหาคลัง › เสียง / เอฟเฟกต์ ----------------
  const LIB_MAX = 300, libQ = { snd: "", fx: "" };
  let libCat = "";
  const libAll = (k) => (!X() ? [] : k === "snd" ? X().sounds.map((s) => ({ name: s.name, path: s.file, cat: "", game: !!s.game, folder: s.folder || "", up: !!s.up })) : X().fx || []);
  // v3.3.0 🎮 เสียงของเกม: ค้นในเซิร์ฟ (รายชื่อจาก FModel) · ▶ ฟังในเกม (ได้ยินคนเดียว) · ➕ เอาเข้าคลัง
  let sndMode = "lib", gres = null, gT = null;
  const gq = { q: "", top: "" };
  const gFind = () => FX.act("gsndFind", { q: gq.q, top: gq.top });
  function gamePage() {
    const tops = gres ? gres.tops : [];
    return `<div class="muted">เสียงที่มีในเกม ${X().gameTotal || 0} เสียง (ชื่ออังกฤษของเกม) · ▶ เล่นในเกม ได้ยินคุณคนเดียว · ➕ เอาเข้าคลังแล้วเลือกใส่ชุดเอฟเฟกต์ได้ ชื่อไทยเว้นไว้ได้${X().audioOn === false ? " · ⚠️ เซิร์ฟยังไม่มีระบบเสียง" : ""}</div>
      <input id="fxg-q" placeholder="ค้นชื่อเสียงหรือโฟลเดอร์ เช่น diffindo, mooncalf idle" value="${esc(gq.q)}" autocomplete="off">
      ${tops.length ? `<div class="fxs-line fxs-wrap">${[["", gres.total], ...tops].map(([c, n]) => `<button class="btn ${c === gq.top ? "p" : "alt"} mini" data-fxg-top="${esc(c)}">${esc(c || "ทั้งหมด")} ${n}</button>`).join("")}</div>` : ""}
      <div id="fxg-res">${gResults()}</div>`;
  }
  function gResults() {
    if (!gres) return `<div class="muted">กำลังโหลด…</div>`;
    return `<div class="muted">พบ ${gres.found}${gres.found > gres.rows.length ? ` · แสดง ${gres.rows.length} อันแรก พิมพ์ค้นเพื่อแคบลง` : ""}${gres.hidden ? ` · ซ่อนไว้ ${gres.hidden} เสียง <button class="btn alt mini" data-fxg-unhide="1">คืนทั้งหมด</button>` : ""}</div>
      <div class="fxl-list fxg-list">${gres.rows.map((r) => `<div class="fxl-row fxg-row"><div class="fxl-name"><b title="${esc(r.e)}">${esc(r.e)}</b><small>${esc(r.f)}</small></div>
        ${r.in ? `<span class="muted">✓ ในคลัง</span>` : `<button class="btn alt mini" data-fxg-add="${esc(r.e)}" title="เอาเข้าคลัง">➕</button><input data-fxg-name="${esc(r.e)}" placeholder="ชื่อไทย (เว้นได้)" maxlength="40">`}
        <button class="btn alt mini" data-fxg-hear="${esc(r.e)}" title="เล่นในเกม">▶</button></div>`).join("") || `<div class="muted">ไม่เจอที่ค้น</div>`}</div>`;
  }
  // v3.7.0 📍 จุดเล่นเสียงของระบบอื่น: เลือกเสียงจากคลังแทนเสียงเดิม
  const SLOT_TH = { Portkey_Treasure: "🗺️ ล่าสมบัติ", Portkey_Potion: "🧪 ปรุงยา", Portkey_Boat: "⛵ เรือ", Portkey_Gnome: "🍄 โนม", "sixski-hud": "❤️ HUD", Portkey_Dormitory: "🏰 หอพัก", Portkey_School: "🎓 โรงเรียน", Portkey_Board: "📋 กระดาน", Portkey_Book: "📖 หนังสือ", Portkey_creator: "✉️ จดหมาย", Portkey_Skills: "📘 สมุดคาถา", "sixski-pets": "🐾 สมุดสัตว์เลี้ยง" };
  function slotPage() {
    const rs = X().slots || [];
    if (!rs.length) return `<div class="muted">ยังไม่มีระบบไหนลงทะเบียนจุดเล่นเสียง (ระบบต้องเปิดอยู่ และเป็นรุ่นที่รองรับ)</div>`;
    const opts = (v) => `<option value="">(เสียงเดิม)</option>${X().sounds.map((x) => `<option value="${esc(x.file)}" ${x.file === v ? "selected" : ""}>${esc(x.name)}</option>`).join("")}`;
    return `<div class="muted">เลือกเสียงจากคลังแทนเสียงเดิมของแต่ละจุด · ▶ ฟังเสียงที่เลือก · ผู้เล่นได้ยินเสียงใหม่ภายในไม่กี่วินาที ไม่ต้อง restart</div>
      ${rs.map((r) => `<div class="fxs-card"><b>${esc(SLOT_TH[r.res] || r.res)}</b><div class="fxl-list fxg-list">${r.list.map((x) => `<div class="fxl-row fxg-row"><div class="fxl-name"><b>${esc(x.name)}</b><small>เดิม: ${esc(String(x.def || "").split("/").pop() || "-")}</small></div>
        <select data-fxslot="${esc(r.res)}|${esc(x.k)}">${opts(x.v)}</select>
        <button class="btn alt mini" data-fxslot-hear="${esc(r.res)}|${esc(x.k)}" title="ฟัง">▶</button></div>`).join("")}</div></div>`).join("")}`;
  }
  function libPage(k) {
    if (!X()) return `<div class="muted">กำลังโหลด…</div>`;
    if (k === "snd") {
      const nGame = X().sounds.filter((x) => x.game).length;
      const tabs = `<div class="fxs-line fxs-wrap"><button class="btn ${sndMode === "lib" ? "p" : "alt"} mini" data-fxl-mode="lib">🔊 ในคลัง ${X().sounds.length}</button><button class="btn ${sndMode === "game" ? "p" : "alt"} mini" data-fxl-mode="game">🎮 เสียงของเกม ${X().gameTotal || 0}</button><button class="btn ${sndMode === "slot" ? "p" : "alt"} mini" data-fxl-mode="slot">📍 จุดเล่นเสียง ${(X().slots || []).reduce((n, r) => n + r.list.length, 0)}</button>${nGame ? `<span class="muted">ในคลังเป็นเสียงของเกม ${nGame}</span>` : ""}</div>`;
      if (sndMode === "game") return `<div class="fxs"><div class="fxs-card">${tabs}${gamePage()}</div></div>`;
      if (sndMode === "slot") return `<div class="fxs"><div class="fxs-card">${tabs}${slotPage()}</div></div>`;
      return `<div class="fxs"><div class="fxs-card">${tabs}
        <div class="fxs-card fxl-add"><b>📤 เพิ่มไฟล์เสียงจากเครื่อง</b><div class="fxs-line fxs-wrap"><input type="file" id="fxl-up" accept=".mp3,.ogg,.wav,audio/mpeg,audio/ogg,audio/wav"><input id="fxl-upname" placeholder="ชื่อไทย (เว้นได้)" maxlength="40"><button class="btn p mini" data-fxl-upgo="1" ${upBusy ? "disabled" : ""}>${upBusy ? `กำลังส่ง ${upBusy}` : "📤 เพิ่มเข้าคลัง"}</button></div>
          <div class="muted">mp3 ogg หรือ wav ไม่เกิน 2 MB · ถ้ากด ▶ แล้วไม่ได้ยิน ให้ restart Portkey_Effects</div>
          <b>🎮 เพิ่มเสียงของเกมด้วยชื่อ</b><div class="fxs-line fxs-wrap"><input id="fxl-gev" placeholder="ชื่อเสียงของเกม เช่น diffindo_cast" maxlength="120"><input id="fxl-gth" placeholder="ชื่อไทย (เว้นได้)" maxlength="40"><button class="btn alt mini" data-fxl-gtry="1" title="เล่นในเกม">▶</button><button class="btn p mini" data-fxl-gadd="1">➕ เอาเข้าคลัง</button></div></div>
        <input id="fxl-q" data-fxl-k="snd" placeholder="ค้นชื่อเสียงในคลัง" value="${esc(libQ.snd)}" autocomplete="off">
        <div id="fxl-res">${libResults("snd")}</div></div></div>`;
    }
    const cats = k === "fx" ? [...new Set(libAll(k).map((e) => e.cat || ""))].filter(Boolean).sort() : [];
    return `<div class="fxs"><div class="fxs-card"><div class="muted">${k === "snd" ? "เสียงที่เลือกใส่ชุดเอฟเฟกต์ได้ · เพิ่มไฟล์ mp3 เองได้ที่โฟลเดอร์ Portkey_Effects/ui/sounds" : X().fxOn ? "เอฟเฟกต์ของเกมที่เลือกใส่ชุดเอฟเฟกต์ได้" : "เกมยังไม่บอกรายการเอฟเฟกต์ ลองใหม่หลังเซิร์ฟเปิดเสร็จ"}</div>
      <input id="fxl-q" data-fxl-k="${k}" placeholder="ค้นชื่อ${k === "snd" ? "เสียง" : "เอฟเฟกต์"}" value="${esc(libQ[k])}" autocomplete="off">
      ${cats.length ? `<div class="fxs-line fxs-wrap">${["", ...cats].map((c) => `<button class="btn ${c === libCat ? "p" : "alt"} mini" data-fxl-cat="${esc(c)}">${esc(c || "ทั้งหมด")}</button>`).join("")}</div>` : ""}
      <div id="fxl-res">${libResults(k)}</div></div></div>`;
  }
  // v3.4.0 ส่งไฟล์ทีละชิ้น (96 KB) · เซิร์ฟต่อชิ้นแล้วเช็กว่าเป็นไฟล์เสียงจริง
  let upBusy = "";
  function upload() {
    const inp = document.getElementById("fxl-up"), f = inp && inp.files && inp.files[0];
    if (!f) { A.a.toast("เลือกไฟล์เสียงก่อน", false); return; }
    if (!/\.(mp3|ogg|wav)$/i.test(f.name)) { A.a.toast("ใช้ได้เฉพาะ mp3 ogg wav", false); return; }
    if (f.size > 2 * 1024 * 1024) { A.a.toast("ไฟล์ใหญ่เกิน 2 MB", false); return; }
    const th = (document.getElementById("fxl-upname") || {}).value || "", rd = new FileReader();
    rd.onload = () => {
      const bytes = new Uint8Array(rd.result), CH = 96 * 1024, n = Math.max(1, Math.ceil(bytes.length / CH)), id = `u${Date.now().toString(36)}`;
      const b64 = (a) => { let t = ""; for (let i = 0; i < a.length; i += 8192) t += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(t); };
      let i = 0;
      const next = () => {
        if (i >= n) { upBusy = ""; render(); return; }
        upBusy = `${i + 1}/${n}`; const b = document.querySelector("[data-fxl-upgo]"); if (b) b.textContent = `กำลังส่ง ${upBusy}`;
        FX.act("sndUp", { id, i, n, file: f.name, name: th, data: b64(bytes.subarray(i * CH, (i + 1) * CH)) });
        i++; setTimeout(next, 120);
      };
      upBusy = `1/${n}`; render(); next();
    };
    rd.onerror = () => A.a.toast("อ่านไฟล์ไม่ได้", false);
    rd.readAsArrayBuffer(f);
  }
  const fLibRow = (e) => `<div class="fxl-row"><div class="fxl-name"><input data-fxl-fname="${esc(e.path)}" value="${esc(/^📁 /.test(e.name) ? "" : e.name)}" placeholder="ชื่อไทย (เว้นได้)" maxlength="40"><small>📁 ${esc(e.path)}</small></div>
    <button class="btn alt mini" data-fxl-hear="${esc(e.path)}" title="ฟังในเมนู">▶</button>${e.up ? `<button class="btn alt mini" data-fxl-fdel="${esc(e.path)}" title="ลบไฟล์">🗑</button>` : ""}</div>`;
  const gLibRow = (e) => { const ev = e.path.slice(6); return `<div class="fxl-row"><div class="fxl-name"><input data-fxl-gname="${esc(ev)}" value="${esc(/^🎮 /.test(e.name) && e.name.slice(3) === ev ? "" : e.name)}" placeholder="ชื่อไทย (เว้นได้)" maxlength="40"><small>🎮 ${esc(e.folder ? `${e.folder}/` : "")}${esc(ev)}</small></div>
    <button class="btn alt mini" data-fxl-hear="${esc(e.path)}" title="เล่นในเกม">▶</button><button class="btn alt mini" data-fxl-gdel="${esc(ev)}" title="เอาออกจากคลัง">🗑</button></div>`; };
  function libResults(k) {
    const qq = norm(libQ[k]).trim(), hit = libAll(k).filter((e) => (k !== "fx" || !libCat || e.cat === libCat) && (!qq || norm(e.name).includes(qq) || norm(e.path).includes(qq)));
    return `<div class="muted">พบ ${hit.length}${hit.length > LIB_MAX ? ` · แสดง ${LIB_MAX} อันแรก พิมพ์ค้นเพื่อแคบลง` : ""}</div>
      <div class="fxl-list">${hit.slice(0, LIB_MAX).map((e) => e.game ? gLibRow(e) : k === "snd" ? fLibRow(e) : `<div class="fxl-row"><div class="fxl-name"><b>${esc(e.name)}</b><small>${esc(e.path)}</small></div>${k === "snd" ? `<button class="btn alt mini" data-fxl-hear="${esc(e.path)}" title="ฟังในเมนู">▶</button>` : ""}</div>`).join("") || `<div class="muted">ไม่เจอที่ค้น</div>`}</div>`;
  }

  // ---------------- ลงทะเบียนกับหน้า กระเป๋า ----------------
  const on = () => !!X();
  const ext = {
    id: "fxlib", logTypes: ["fxLib"],
    subs: {
      [TAB_ITEMS]: [{ id: SUB, label: "🎬 ชุดเอฟเฟกต์", show: on, render: setsPage }],
      [TAB_LIB]: [{ id: "fxsnd", label: "🔊 เสียง", show: on, render: () => libPage("snd"), before: "img" }, { id: "fxfx", label: "✨ เอฟเฟกต์", show: on, render: () => libPage("fx"), before: "img" }],
    },
    onClick, onInput, onChange,
    afterRender() { if (pl) plDraw(); },   // v3.4.0 แถบเล่นเสียงอยู่ต่อหลังหน้าวาดใหม่
  };
  (function join() { const a = A.a; if (a && typeof a.registerExt === "function") a.registerExt(ext); else setTimeout(join, 200); })();
  // ปุ่มจากหน้าอื่น (เช่น ฟาร์ม): data-fxset-go="<เลขชุด>" = เปิดหน้าจัดชุดที่ชุดนั้น
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-fxset-go]"); if (!b || !A.a) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!dirty) openSet(b.dataset.fxsetGo || "");
    window.SX.go("bag"); A.a.setSub(TAB_ITEMS, SUB);
  }, true);
})();
