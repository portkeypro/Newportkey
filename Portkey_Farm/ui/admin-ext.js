// =====================================================================
// Portkey_Farm: หน้า 🌱 ฟาร์ม ในเมนู ADMIN ของ sixski-admin (v3.0.0 โหลดผ่าน ui/sixski-bridge.js ที่จำลอง window.PKAdmin ของเมนู F6 เดิม)
// เมนูย่อย: ตั้งค่าพืช / กำหนดจุดปลูก (+ แม่แบบ) / ตั้งค่าฟาร์ม / ต้นที่ปลูกอยู่
// ช่องเลือก (dropdown) วาดเองใน ui/sixski-bridge.js (ยกมาจาก Portkey_Admin v1.5.1)
// ทุกปุ่ม 👁 (ลอง/ดูในเกม) ย่อหน้าต่างแอดมินไปชิดขวา (F6 = กลับเมนู)
// ทุกคำสั่งส่งเป็น "farm.xxx" ให้เซิร์ฟเวอร์ Portkey_Farm ตรวจสิทธิ์อีกครั้ง
// =====================================================================
(() => {
  const BASE = "/Portkey_Farm/ui/";
  const A = window.PKFarmAdmin || window.PKAdmin;   // v3.0.1 ไม่ใช้ของหน้ากระเป๋าที่อาจโหลดทับ
  const esc = A.esc, $ = A.$, val = A.val, P = A.P;
  const F = () => (A.S && A.S.ext && A.S.ext.farm) || null;
  // v2.4.2 ชุดจาก 🎬 คลังเอฟเฟกต์ (Portkey_Effects) · inherit = ต่อพืช ("" ตามค่ากลาง, "-" ไม่ใช้)
  const FXK = { anim: "🎬 ท่าทาง", snd: "🔊 เสียง", fx: "✨ เอฟเฟกต์", hand: "✋ ของในมือ", obj: "📦 ของโผล่", st: "🩸 สถานะ", combo: "🧩 ชุดรวม" };
  // v2.7.0 ชุดตอนปลูก (done = ✨ เอฟเฟกต์ตอนปลูกเสร็จ ใช้รายการชุดเอฟเฟกต์)
  const PLK = [["anim", "anim", "🎬 ท่าทาง"], ["snd", "snd", "🔊 เสียง"], ["done", "fx", "✨ ตอนปลูกเสร็จ"], ["hand", "hand", "✋ ของในมือ"], ["obj", "obj", "📦 ของโผล่"], ["combo", "combo", "🧩 ชุดรวม"]];
  const setName = (kind, id) => { if (!id) return "(ไม่ใช้)"; if (String(id).startsWith("clip:")) return `🎞️ ${clipName(id)}`; const x = (((F() || {}).fxSets || {})[kind] || []).find((y) => y.id === id); return x ? x.name : "⚠ ชุดที่ถูกลบไปแล้ว"; };
  // v2.9.7 ท่าเดี่ยวจาก 📚 คลัง (คลังของเซิร์ฟ) เลือกได้ในทุกช่องท่า · ค่าที่เก็บ "clip:<path>"
  const libAnims = () => (((F() || {}).library || {}).anims || []).filter((x) => x && x.path);
  const clipName = (v) => { const pth = String(v).slice(5), x = libAnims().find((y) => y.path === pth); return x ? x.name || pth.split("/").pop() : "⚠ ท่าที่ถูกลบจากคลังแล้ว"; };
  const clipGroup = (pre, cur) => { const L = libAnims(); return L.length ? `<optgroup label="🎞️ ท่าเดี่ยวจาก 📚 คลัง">${L.map((x) => { const v = `${pre}clip:${x.path}`; return `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>🎞️ ${esc(x.name || x.path.split("/").pop())}</option>`; }).join("")}</optgroup>` : ""; };
  const clipMiss = (pre, cur) => (cur.startsWith(`${pre}clip:`) && !libAnims().some((x) => `${pre}clip:${x.path}` === cur) ? `<option value="${esc(cur)}" selected>⚠ ท่าที่ถูกลบจากคลังแล้ว</option>` : "");
  const clipKeep = (pre, cur) => (cur.startsWith(`${pre}clip:`) ? `<option value="${esc(cur)}" selected>🎞️ ${esc(clipName(cur.slice(pre.length)))}</option>` : "");
  function fxSetSel(attr, kind, val, inherit) {
    const L = (F() || {}).fxSets;
    if (!L) return `<span class="muted">ติดตั้ง Portkey_Effects ก่อน</span>`;
    const list = L[kind] || [], v = val || "";
    const head = inherit ? (kind === "st" ? [["", "(ไม่ใช้)"]] : [["", "ตามค่ากลาง"], ["-", "(ไม่ใช้)"]]) : [["", "(ไม่ใช้)"]];
    const isClip = kind === "anim" && v.startsWith("clip:");
    const miss = v && v !== "-" && !isClip && !list.some((x) => x.id === v) ? `<option value="${esc(v)}" selected>⚠ ชุดที่ถูกลบไปแล้ว</option>` : "";
    const sets = list.map((x) => `<option value="${esc(x.id)}" ${v === x.id ? "selected" : ""}>${esc(x.name)}${x.len ? ` · ${x.len} วิ` : ""}</option>`).join("");
    return `<select ${attr} data-search="1" style="flex:1">${head.map(([k, t]) => `<option value="${k}" ${v === k ? "selected" : ""}>${t}</option>`).join("")}${miss}${kind === "anim" ? `${clipMiss("", v)}${sets ? `<optgroup label="🎬 ชุดท่า">${sets}</optgroup>` : ""}${clipGroup("", v)}` : sets}</select>`;
  }
  // v2.8.0 ชุดเอฟเฟกต์ของพืช: ช่องเดียว · ปุ่มกรองตามชนิด · ค้นหาได้ (ค่าที่เก็บ: fxSets = { ชนิด: id })
  const FXORD = ["anim", "snd", "fx", "hand", "obj", "st", "combo"];
  // v2.9.8 ช่องชุดท่า (ตอนปลูก · ตอนเก็บ · ค่ากลางตอนเก็บ): ปุ่มกรองเหลือ 🎬 ชุดท่า กับ 🎞️ ท่าจากคลัง
  // ชนิดอื่นที่เคยเลือกไว้ (เสียง เอฟเฟกต์ ฯลฯ) ยังเห็นเป็น "ชุดเดิม" จนกว่าจะเลือกใหม่
  let fxCat = "", psCat = "", hvCat = "";
  const HVK = ["anim", "snd", "fx", "hand", "obj", "combo"];
  function animPick({ store, keys, libOf, labOf, cat, catAttr, selAttr, head }) {
    const L = (F() || {}).fxSets;
    if (!L) return `<span class="muted">ติดตั้ง Portkey_Effects ก่อน</span>`;
    const st = store || {}, on = keys.filter((k) => st[k] && st[k] !== "-");
    const none = head.some(([v]) => v === "-") && keys.filter((k) => k !== "st").every((k) => st[k] === "-");
    const cur = on.length ? `${on[0]}:${st[on[0]]}` : none ? "-" : "";
    const sets = L.anim || [];
    const optS = (x) => `<option value="anim:${esc(x.id)}" ${cur === `anim:${x.id}` ? "selected" : ""}>🎬 ${esc(x.name)}${x.len ? ` · ${x.len} วิ` : ""}</option>`;
    const body = (cat !== "clip" && sets.length ? `<optgroup label="🎬 ชุดท่า">${sets.map(optS).join("")}</optgroup>` : "") + (cat !== "set" ? clipGroup("anim:", cur) : "");
    let extra = "";
    if (on.length) {
      const k = on[0], id = String(st[k]), isClip = id.startsWith("clip:");
      const shown = k === "anim" && (isClip ? cat !== "set" && libAnims().some((x) => `clip:${x.path}` === id) : cat !== "clip" && sets.some((x) => x.id === id));
      if (!shown) extra = `<option value="${esc(cur)}" selected>${k === "anim" ? (isClip ? `🎞️ ${esc(clipName(id))}` : `🎬 ${esc(setName("anim", id))}`) : `${esc(labOf(k))} › ${esc(setName(libOf(k), id))} (ชุดเดิม)`}</option>`;
    }
    const pill = (v, t) => `<button class="pill ${cat === v ? "on" : ""}" ${catAttr}="${v}">${t}</button>`;
    const pills = `<div class="row fp-catpills"><span class="muted">กรอง</span>${pill("", "ทั้งหมด")}${pill("set", "🎬 ชุดท่า")}${pill("clip", "🎞️ ท่าจากคลัง")}</div>`;
    const more = on.length > 1 ? `<span class="muted" title="ข้อมูลเดิมเลือกไว้หลายชุด · เลือกใหม่ในช่องนี้จะเหลือชุดเดียว">+${on.length - 1} ชุดเดิม</span>` : "";
    return `${pills}<div class="row" style="flex-wrap:nowrap"><select ${selAttr} data-search="1" style="flex:1;min-width:0">${head.map(([v, t]) => `<option value="${v}" ${cur === v ? "selected" : ""}>${t}</option>`).join("")}${extra}${body}</select>${more}${editSet("anim")}</div>`;
  }
  const fxOneSel = (d) => animPick({ store: d.fxSets, keys: FXORD, libOf: (k) => k, labOf: (k) => FXK[k], cat: fxCat, catAttr: "data-fp-fxcat", selAttr: 'data-fp-tfx1="1"', head: [["", "ตามค่ากลาง"], ["-", "(ไม่ใช้)"]] });
  const psOneSel = (d) => animPick({ store: d.plantSets, keys: PLK.map(([k]) => k), libOf: (k) => (PLK.find((x) => x[0] === k) || [])[1] || k, labOf: (k) => (PLK.find((x) => x[0] === k) || [])[2] || k, cat: psCat, catAttr: "data-fp-pscat", selAttr: 'data-fp-tps1="1"', head: [["", "ตามค่ากลาง"], ["-", "(ไม่ใช้)"]] });
  const hvOneSel = (h) => animPick({ store: (h && h.sets) || {}, keys: HVK, libOf: (k) => k, labOf: (k) => FXK[k], cat: hvCat, catAttr: "data-fp-hvcat", selAttr: 'data-fp-hvfx1="1"', head: [["", "(ไม่ใช้)"]] });
  // v2.6.4 ✏️ ไปแก้ชุดใน 🎬 คลังเอฟเฟกต์ (แท็บของ Portkey_Effects)
  const editSet = (kind) => ((F() || {}).fxSets ? `<button class="obtn alt mini" data-sub="fxlib:${kind}" title="ไปแก้ชุดใน 🎬 คลังเอฟเฟกต์">✏️</button>` : "");
  const fxRow = (kind, sel) => `<div class="row" style="flex-wrap:nowrap"><span class="fp-lab">${FXK[kind]}</span>${sel}${editSet(kind)}</div>`;
  const act = (type, data) => A.act(`farm.${type}`, data);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const STEAL_TEXT = '{พืช}ของคุณที่ "{จุด}" ถูก{คน}เก็บไปแล้ว';
  // v2.6.3 ชื่อตำแหน่งบนจอแบบอ่านง่าย (x, y = 0..1)
  const posName = (x, y) => { const h = x < 0.34 ? "ซ้าย" : x > 0.66 ? "ขวา" : "", v = y < 0.34 ? "บน" : y > 0.66 ? "ล่าง" : ""; return h && v ? `${v}${h}` : h || v ? `${h || v} · กลางจอ` : "กลางจอ"; };
  const posCard = (t, rows) => `<div style="flex:1;min-width:140px;padding:8px 10px;border:1px solid var(--m-line2);border-radius:4px;background:var(--c0d1b26, #0d1b26);font-size:12.5px"><div style="color:var(--m-gold);font-weight:700;margin-bottom:4px">${t}</div>${rows.map(([k, v]) => `<div style="display:flex;justify-content:space-between"><span style="color:var(--m-mut)">${k}</span><b style="font-weight:600">${v}</b></div>`).join("")}</div>`;
  const TAB = "farm";
  const G = () => window.PKFarmGame || { families: [], pots: [], meshes: [] };
  const rerender = () => { const a = document.activeElement; if (a && a.blur && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) a.blur(); A.render(); };
  const SIZE_TH = { s: "ต้นเล็ก", m: "ต้นกลาง", l: "ต้นใหญ่" };
  const SIZES = ["s", "m", "l"];
  const FRAME_TH = [["magic", "แบบถังหมัก"], ["game", "แบบในเกม"], ["gold", "กรอบทอง"], ["image", "รูปของฉัน"]];   // v3.10.0 แบบถังหมัก = ค่าเริ่มต้น

  let typeDraft = null, typeUnits = [], sizeFilter = "", copySrc = "";
  let shopSel = "", shopQ = "", shopDD = false, shopDraft = {};   // ขายเมล็ด: seedId -> { sell, price }
  let fixId = "", ptSel = "", propPick = null, propQ = "", tplOpen = false, tplName = "";
  let plantQ = "", plantFilter = "", setDraft = null, fxPv = { fx: "", where: "front", scale: 1 };
  let pending = "", reloadSet = false, pendingPt = "";

  // ---------------- ตัวช่วย ----------------
  const shortName = (p) => (p ? p.slice(p.lastIndexOf("/") + 1).split(".")[0] : "");
  const items = () => F().items || [];
  // v2.8.0 รูปเมล็ด/ผลผลิตใช้รูปของไอเท็มที่เลือก (ตั้งรูปเองทับได้)
  const itemImg = (id) => ((items().find((i) => i.id === id) || {}).image) || "";
  // v2.9.4 รูปของไอเท็มที่เลือกใน dropdown มาก่อน (แก้รูปในกระเป๋าแล้วอัปเดตตาม) · รูปที่เก็บไว้ในพืชใช้เมื่อไอเท็มไม่มีรูป
  const seedImg = (d) => itemImg(d.seed) || d.seedImage || "";
  const yieldImg = (d) => itemImg(((d.yields || [])[0] || {}).itemId) || "";
  // v2.9.5 รูปต้น (ใช้บนการ์ดเติบโตและรายการพืช) เลือกแยกจากรูปผลผลิต · ยังไม่ได้เลือก ใช้รูปไอเท็มผลผลิตหลัก
  const plantImg = (d) => d.yieldImage || yieldImg(d);   // v2.8.0 รูปป้าย: รูปที่เลือกจากคลัง > รูปไอเท็มผลผลิตหลัก
  const pic = (rel) => `<span class="fp-imgcell ${rel ? "" : "none"}" title="${rel ? "รูปของไอเท็มที่เลือก" : "ไอเท็มนี้ยังไม่มีรูป"}">${rel ? `<img src="${esc(imgUrl(rel))}" alt="">` : "⛔"}</span>`;   // v2.8.0 พรีวิวรูปไอเท็ม
  const bagLabel = (id) => ((items().find((i) => i.id === id) || {}).label) || "";
  const dupSeed = (d) => !!d.seed && (F().types || []).some((t) => t.id !== d.id && t.seed === d.seed);
  const itemOpts = (sel, none) => `${none ? `<option value="">${none}</option>` : ""}${items().map((i) => `<option value="${esc(i.id)}" ${i.id === sel ? "selected" : ""}>${esc(i.label)} (${esc(i.id)})</option>`).join("")}`;
  // v2.8.0 ช่องเลือกไอเท็ม: กรองตามหมวดของกระเป๋า + ค้นหาได้ (หมวดดึงจาก 🎒 กระเป๋า)
  const iCat = {};
  const bagCats = () => ((A.S && A.S.ext && A.S.ext.bag && A.S.ext.bag.categories) || []);
  const catLabel = (id) => { const c = bagCats().find((x) => x.id === id); return c ? `${c.icon || "📁"} ${c.label}` : (id || "อื่น ๆ"); };
  const itemCats = () => { const ids = [...new Set(items().map((i) => i.category || "other"))]; const order = bagCats().map((c) => c.id); return ids.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999)); };
  const catPills = (key) => { const cat = iCat[key] || ""; return `<div class="row fp-catpills"><span class="muted">หมวด</span><button class="pill ${cat ? "" : "on"}" data-fp-icat="${esc(key)}" data-fp-icatv="">ทั้งหมด</button>${itemCats().map((c) => `<button class="pill ${c === cat ? "on" : ""}" data-fp-icat="${esc(key)}" data-fp-icatv="${esc(c)}">${esc(catLabel(c))}</button>`).join("")}</div>`; };
  const itemSel = (attr, sel, none, key) => {
    const cat = iCat[key] || "";
    const opt = (i) => `<option value="${esc(i.id)}" ${i.id === sel ? "selected" : ""}>${esc(i.label)} (${esc(i.id)})</option>`;
    const list = items().filter((i) => !cat || (i.category || "other") === cat || i.id === sel);
    const body = cat ? list.map(opt).join("") : itemCats().map((c) => { const g = list.filter((i) => (i.category || "other") === c); return g.length ? `<optgroup label="${esc(catLabel(c))}">${g.map(opt).join("")}</optgroup>` : ""; }).join("");
    return `<select ${attr} data-search="1" style="flex:1 1 0;min-width:0;max-width:420px">${none ? `<option value="">${none}</option>` : ""}${body}</select>`;
  };
  const libOpts = (kind, sel, none) => {
    const list = (F().library || {})[kind] || [];
    const known = !sel || list.some((x) => x.path === sel);
    return `<option value="">${none}</option>${known ? "" : `<option value="${esc(sel)}" selected>(เดิม) ${esc(shortName(sel))}</option>`}${list.map((x) => `<option value="${esc(x.path)}" ${x.path === sel ? "selected" : ""}>${esc(x.name)}</option>`).join("")}`;
  };
  const keyName = (k) => (A.keyLabel ? A.keyLabel(k) : String(k || "").toUpperCase());
  // v2.7.7 ใช้วิธีแสดงรูปของกระเป๋า (Portkey_Bag v1.9.1) ถ้ามี: รูปที่เพิ่งเพิ่มเข้าคลังแต่ยังไม่ ensure ก็เห็น
  const imgUrl = (rel) => (rel ? (/^(https?:|\/|fw:)/.test(rel) ? rel : typeof window.PKBagImg === "function" ? window.PKBagImg(rel) : (F().imageBase || "/Portkey_Bag/ui/") + rel) : "");
  const thumb = (rel, name) => (rel ? `<img class="fp-thumb" src="${esc(imgUrl(rel))}" alt="">` : `<span class="fp-ph">ยังไม่มีรูป</span>`);
  const fmtMs = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`; };
  const fmtSec = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} ชม. ${Math.round((s % 3600) / 60)} นาที` : s >= 60 ? `${Math.floor(s / 60)} นาที${s % 60 ? ` ${s % 60} วินาที` : ""}` : `${s} วินาที`);
  const unitOf = (sec) => (sec >= 60 && sec % 60 === 0 ? "min" : "sec");
  const timeIn = (attr, sec, unit) => `<span class="fp-time"><input type="number" min="0" ${attr} data-fp-v="1" value="${unit === "min" ? sec / 60 : sec}"><select ${attr} data-fp-u="1"><option value="sec" ${unit === "sec" ? "selected" : ""}>วินาที</option><option value="min" ${unit === "min" ? "selected" : ""}>นาที</option></select></span>`;
  // 👁 ย่อหน้าต่างไปชิดขวา
  // v3.13.1 ลองฝน = ย่อหน้าต่าง + นับถอยหลังตามวินาทีฝน (เหมือนลองบัว)
  function tryRain(can, gfert, title) {
    const rn = can.rain || {};
    const sec = Math.ceil(Math.max(Number(rn.sec) || 4, rn.clip ? Number(rn.clipSec) || 0 : 0, gfert ? Number(gfert.sec) || 0 : 0) + 1);
    act("previewCan", { can, fert: !!gfert, gfert: gfert || {} });
    mini({ seconds: sec, title, label: `${({ Small_Plant: "เล็ก", Medium_Plant: "กลาง", Large_Plant: "ใหญ่" })[rn.size] || "เล็ก"}${gfert ? " + ปุ๋ย" : ""}`, onStop: () => act("previewStop", {}) });
  }
  function mini(opts) { if (typeof A.miniPlay !== "function") { A.toast("หน้าฟาร์มยังโหลดไม่ครบ ลองเปิดเมนูใหม่", false); return false; } A.miniPlay(opts); return true; }
  function startBuild(kind, data, title, label, lines) {
    if (typeof A.miniPlay !== "function") { A.toast("หน้าฟาร์มยังโหลดไม่ครบ ลองเปิดเมนูใหม่", false); return; }
    act("buildStart", { kind, ...data });
    A.miniPlay({ persistent: true, title, label, lines, info: "เดินด้วย W/A/S/D ได้ตามปกติ", onStop: () => act("buildStop", {}) });
  }
  const famOf = (key) => G().families.find((f) => f.key === key) || null;
  function modelOpts(sel, fam) {
    const famList = fam ? fam.stages.filter(Boolean) : [];
    const all = [...new Set([...G().families.flatMap((f) => f.stages.filter(Boolean)), ...G().meshes])];
    const other = all.filter((x) => !famList.includes(x));
    const known = !sel || all.includes(sel);
    return `<option value="">(ไม่มี: ใช้ขั้นก่อนหน้า)</option>${known ? "" : `<option value="${esc(sel)}" selected>${esc(shortName(sel))}</option>`}
      ${famList.length ? `<optgroup label="${esc(fam.th)}">${famList.map((x) => `<option value="${esc(x)}" ${x === sel ? "selected" : ""}>${esc(shortName(x))}</option>`).join("")}</optgroup>` : ""}
      <optgroup label="อื่น ๆ">${other.map((x) => `<option value="${esc(x)}" ${x === sel ? "selected" : ""}>${esc(shortName(x))}</option>`).join("")}</optgroup>`;
  }
  // ---------------- เลือกรูป (ตารางรูป) ----------------
  const IMG_CAT_TH = [["", "ทั้งหมด"], ["items", "ไอเท็ม"], ["signs", "ป้าย"], ["icons", "ไอคอน"]];
  let imgPick = null;   // { target: "seedImage" | "yieldImage" | "label", cat }
  const imgName = (rel) => { const x = (F().images || []).find((y) => y.path === rel); return x ? x.name || x.file : shortName(rel); };
  function imgField(target, sel, from) {
    return `<div class="fp-imgf">${thumb(sel || from)}<span class="nm">${sel ? esc(imgName(sel)) : from ? `<span class="muted">รูปของไอเท็มที่เลือก</span>` : `<span class="muted">(ไม่มีรูป)</span>`}</span>
      <button class="btn alt mini" data-fp-imgpick="${target}">🖼️ เลือกรูป</button>${sel ? `<button class="btn alt mini" data-fp-imgclear="${target}" title="ไม่ใช้รูป">×</button>` : ""}</div>`;
  }
  // ปลายทางของรูป: ในหน้าต่างพืช (seedImage / yieldImage / label) หรือในตั้งค่าฟาร์ม (fert0 / fert1 / hvbg)
  function imgGet(target) {
    if (/^fert\d+$/.test(target)) { const f = setDraft && setDraft.ferts[Number(target.slice(4))]; return f ? f.image || "" : ""; }
    if (target === "hvbg") return setDraft ? setDraft.harvest.bgImage || "" : "";
    if (!typeDraft) return "";
    return target === "label" ? (typeDraft.label || {}).image || "" : typeDraft[target] || "";
  }
  function imgSet(target, v) {
    if (/^fert\d+$/.test(target)) { const f = setDraft && setDraft.ferts[Number(target.slice(4))]; if (f) f.image = v; return; }
    if (target === "hvbg") { if (setDraft) setDraft.harvest.bgImage = v; return; }
    if (!typeDraft) return;
    if (target === "label") typeDraft.label = { ...(typeDraft.label || { frame: "image" }), image: v }; else typeDraft[target] = v;
  }
  function imgPicker() {
    const sel = imgGet(imgPick.target);
    const all = (F().images || []).filter((x) => !imgPick.cat || x.cat === imgPick.cat);
    const title = { seedImage: "รูปเมล็ด", pickImage: "รูปต้นในหน้าต่างปลูก", yieldImage: "รูปต้น (ใช้บนการ์ดเติบโต)", label: "รูปกรอบป้าย", fert0: "รูปปุ๋ยชนิดที่ 1", fert1: "รูปปุ๋ยชนิดที่ 2", hvbg: "รูปพื้นหลังปุ่มกดค้าง" }[imgPick.target] || "รูป";
    return `<div class="fp-modal fp-modal2"><div class="fp-win" style="width:min(820px,94%);height:86%">
      <header><h2>เลือก${title}</h2><input id="fp-imgq" placeholder="🔍 ค้นหาชื่อรูป" autocomplete="off" style="flex:1">
        ${imgPick.target === "yieldImage" && sel ? `<button class="btn alt mini" data-fp-imgreset="1" title="ไม่ใช้รูปที่เลือก กลับไปใช้รูปไอเท็มผลผลิตหลัก">↺ ใช้รูปไอเท็ม</button>` : ""}<button class="btn alt mini" data-fp-rescan="1">🔄 โหลดรูปใหม่</button><button class="x" data-fp-imgclose="1">&times;</button></header>
      <div class="fp-body"><div class="row">${IMG_CAT_TH.map(([k, t]) => `<button class="pill ${imgPick.cat === k ? "on" : ""}" data-fp-imgcat="${k}">${t}</button>`).join("")}<span class="muted">${all.length} รูป · กดที่รูปเพื่อเลือก</span></div>
        <div class="fp-imggrid">${all.map((x) => `<button class="fp-ig ${x.path === sel ? "on" : ""}" data-fp-imgset="${esc(x.path)}" data-q="${esc(((x.name || "") + " " + x.file).toLowerCase())}" title="${esc(x.name || x.file)}"><img src="${esc(imgUrl(x.path))}" alt="" loading="lazy"><span>${esc(x.name || x.file)}</span></button>`).join("") || `<div class="muted">ไม่มีรูปในหมวดนี้</div>`}</div>
        <div class="muted">ใส่รูปเอง: วางไฟล์ในโฟลเดอร์ Portkey_Bag\\ui\\img\\items (ไอเท็ม) หรือ img\\signs (ป้าย) แล้วกด 🔄 โหลดรูปใหม่</div></div>
    </div></div>`;
  }



  // =====================================================================
  // 🌿 ตั้งค่าพืช: ช่องพืชแบบไอคอน 2 กล่อง + กรองขนาด + ขายเมล็ดในร้านค้า + หน้าต่างตั้งค่าพืช
  // =====================================================================
  function plantRows() {
    const f = F(), rows = [];
    for (const g of f.gamePlants) { const t = f.types.find((x) => x.id === g.id); rows.push({ id: g.id, key: g.key, name: t ? t.name : g.name, stages: t ? t.stages.length : g.stages, size: t ? t.size : g.size, image: t ? plantImg(t) || g.image : g.image, on: !!(t && t.enabled), t }); }
    for (const t of f.types) if (!rows.some((r) => r.id === t.id)) rows.push({ id: t.id, name: t.name, stages: t.stages.length, size: t.size, image: plantImg(t), on: !!t.enabled, t });
    return rows;
  }
  // =====================================================================
  // v2.4.0 🌿 ตั้งค่าพืช: 🃏 การ์ด (เปิด/ปิดพืช · ร้านค้า) / 📊 ตาราง (ตั้งค่าพืช · กางแถวดูขั้นสูง · แก้หลายแถวทีเดียว)
  // =====================================================================
  let bySizeOn = false, tView = "cards", tQ = "", offSel = new Set(), tSel = new Set(), tDrafts = {}, tUnits = {}, openRow = "", imgRow = "", shopMode = "all", onlySelling = false;
  const tOrig = (id) => (F().types || []).find((x) => x.id === id) || null;
  function tDraft(id) {
    if (!tDrafts[id]) { const t = tOrig(id); if (!t) return null; tDrafts[id] = clone(t); tUnits[id] = tDrafts[id].stages.map((s) => unitOf(s.sec)); }
    return tDrafts[id];
  }
  const tDirty = (id) => !!tDrafts[id] && tOrig(id) && JSON.stringify(tDrafts[id]) !== JSON.stringify(tOrig(id));
  const tCur = (t) => tDrafts[t.id] || t;
  const growSec = (d) => d.stages.slice(0, d.stages.length - 1).reduce((a, s) => a + (Number(s.sec) || 0), 0);
  // v2.8.0 เวลาโตต่อขั้น: กรอกค่าเดียว ทุกขั้น (ยกเว้นโตเต็มที่) ใช้เวลาเท่ากัน
  const stageSec = (d) => { const n = d.stages.length - 1; return n > 0 ? Math.round(growSec(d) / n) : 0; };
  function setStageSec(d, sec) {
    const v = Math.max(0, Math.round(Number(sec) || 0)), n = d.stages.length - 1;
    d.stages.forEach((s, i) => { if (i < n) s.sec = v; });
    tUnits[d.id] = d.stages.map((s) => unitOf(s.sec));
  }
  const unitSel = (attr, u) => `<select ${attr}><option value="sec" ${u === "sec" ? "selected" : ""}>วินาที</option><option value="min" ${u === "min" ? "selected" : ""}>นาที</option></select>`;
  let tGrowU = {}, bkGrowU = "sec";
  function setGrowMin(d, min) {
    const want = Math.max(0, Math.round(Number(min) * 60)), n = d.stages.length - 1, old = growSec(d);
    if (n < 1) return;
    d.stages.forEach((s, i) => { if (i < n) s.sec = old > 0 ? Math.round((Number(s.sec) || 0) * want / old) : Math.round(want / n); });
    tUnits[d.id] = d.stages.map((s) => unitOf(s.sec));
  }
  function openTypeRow(id) {
    openRow = openRow === id ? "" : id;
    typeDraft = openRow ? tDraft(openRow) : null;
    typeUnits = openRow ? tUnits[openRow] : [];
  }
  const shopCount = (t) => (F().shops || []).filter((sh) => (sh.stock || []).some((x) => x.itemId === t.seed)).length;
  const qFit = (name) => !tQ || String(name || "").toLowerCase().includes(tQ.toLowerCase());
  function typesPage() {
    const rows = plantRows();
    const fit = (r) => (!sizeFilter || r.size === sizeFilter) && qFit(r.name);
    const cnt = (z) => rows.filter((r) => (!z || r.size === z) && qFit(r.name)).length;
    const warn = F().bagOk ? "" : `<div class="fp-warn">ต้องอัปเดต Portkey_Bag เป็น v1.4.1 ก่อน ถึงจะสร้างเมล็ดและผลผลิตให้อัตโนมัติได้</div>`;
    const top = `${warn}<div class="row toprow fp-ttop">
        <button class="pill big ${tView === "cards" ? "on" : ""}" data-fp-tview="cards">🃏 การ์ด (เปิด/ปิดพืช · ร้านค้า)</button>
        <button class="pill big ${tView === "table" ? "on" : ""}" data-fp-tview="table">📊 ตาราง (ตั้งค่าพืช)</button>
        <input id="fp-tq" class="fp-search" placeholder="🔍 ค้นชื่อพืช" value="${esc(tQ)}" autocomplete="off">
        ${[["", "ทั้งหมด"], ...SIZES.map((z) => [z, SIZE_TH[z].replace("ต้น", "")])].map(([k, t]) => `<button class="pill ${sizeFilter === k ? "on" : ""}" data-fp-szf="${k}">${t} (${cnt(k)})</button>`).join("")}</div>`;
    return top + (tView === "table" ? typesTable(rows.filter((r) => r.on && r.t).filter(fit)) : typesCards(rows, fit) + shopSection()) + (imgPick ? imgPicker() : "");
  }
  function typesCards(rows, fit) {
    const left = rows.filter((r) => !r.on && fit(r)), right = rows.filter((r) => r.on && fit(r));
    for (const id of [...offSel]) if (!left.some((r) => r.id === id)) offSel.delete(id);
    const card = (r) => `<div class="fp-tile ${offSel.has(r.id) ? "sel" : ""}" data-fp-tick="${esc(r.id)}" title="คลิกเพื่อติ๊ก" draggable="true" data-fp-drag="l:${esc(r.id)}">
        <span class="fp-ck">${offSel.has(r.id) ? "✓" : ""}</span>${r.key ? `<button class="x eye" data-fp-gprev="${esc(r.key)}" title="ดูตอนโตเต็มที่ในเกม (ย่อหน้าต่าง)">👁</button>` : ""}
        ${r.image ? `<img src="${esc(imgUrl(r.image))}" alt="">` : `<span class="ic">🌿</span>`}<b>${esc(r.name)}</b><small>(${SIZE_TH[r.size] || "-"})</small></div>`;
    const oncard = (r) => {
      const t = r.t || {}, noImg = !plantImg(t), bad = !t.seed || !(t.yields || []).length, n = shopCount(t);
      return `<div class="fp-tile on ${noImg ? "noimg" : ""}" data-fp-oncard="${esc(r.id)}" title="คลิกเพื่อไปตั้งค่าที่แถวนี้ในแท็บตาราง" draggable="true" data-fp-drag="r:${esc(r.id)}">
        <span class="fp-badge">${noImg ? "⛔" : ""}${bad ? "⚠" : ""}</span><button class="x" data-fp-deny="${esc(r.id)}" title="ปิดไม่ให้ปลูกใหม่">✕</button>
        ${r.image ? `<img src="${esc(imgUrl(r.image))}" alt="">` : `<span class="ic">🌿</span>`}<b>${esc(r.name)}</b><small>(${SIZE_TH[r.size] || "-"}) · 🏪 ${n} ร้าน</small></div>`;
    };
    return `<div class="fp-two2">
        <div class="box fp-tbox" data-fp-drop="l"><h3>🚫 ยังไม่เปิดให้ปลูก <span class="muted">(${left.length})</span><span style="flex:1"></span>
          <button class="btn alt mini" data-fp-tickall="1">${left.length && left.every((r) => offSel.has(r.id)) ? "ไม่ติ๊กเลย" : "ติ๊กทั้งหมด"}</button>
          <button class="btn ${offSel.size ? "gold" : "alt"} mini" data-fp-allowsel="1" ${offSel.size ? "" : "disabled"}>✅ อนุญาตที่เลือก (${offSel.size})</button></h3>
          <div class="fp-tiles">${left.map(card).join("") || `<div class="muted">ไม่มี</div>`}</div>
          <div class="muted">คลิกการ์ดเพื่อติ๊ก แล้วกด ✅ อนุญาตที่เลือก · ครั้งแรกจะสร้างเมล็ดและผลผลิตในกระเป๋าให้</div></div>
        <div class="box fp-tbox" data-fp-drop="r"><h3 class="ok">✅ อนุญาตให้ปลูก <span class="muted">(${right.length})</span></h3>
          <div class="fp-tiles">${right.map(oncard).join("") || `<div class="muted">ยังไม่มี · ติ๊กพืชทางซ้ายแล้วกดอนุญาต</div>`}</div>
          <div class="muted">คลิกการ์ด = ไปตั้งค่าที่แถวนั้นในแท็บตาราง · ✕ = ปิดไม่ให้ปลูกใหม่ (ต้นที่ปลูกอยู่โตต่อได้) · ⛔ ยังไม่มีรูป · ⚠ ยังไม่มีเมล็ดหรือผลผลิต · 🏪 = ขายกี่ร้าน</div></div>
      </div>`;
  }
  function typesTable(rows) {
    for (const id of [...tSel]) if (!rows.some((r) => r.id === id)) tSel.delete(id);
    const all = rows.length && rows.every((r) => tSel.has(r.id));
    const nDirty = Object.keys(tDrafts).filter(tDirty).length;
    const img = (id, field, rel) => `<button class="fp-imgcell ${rel ? "" : "none"}" data-fp-timg="${esc(id)}:${field}" title="กดเพื่อเลือกรูปจากคลัง · รูปต้น ใช้บนการ์ดเติบโต แยกจากรูปผลผลิต (ถ้าไม่เลือก ใช้รูปไอเท็มผลผลิตหลัก)">${rel ? `<img src="${esc(imgUrl(rel))}" alt="">` : "⛔"}</button>`;   // v2.8.0 รูปป้าย
    const row = (r, i) => {
      const d = tCur(r.t), y = d.yields[0] || { min: 0, max: 0 }, open = openRow === r.id, dirty = tDirty(r.id);
      return `<div class="fp-trow ${i % 2 ? "odd" : ""} ${open ? "open" : ""} ${dirty ? "chg" : ""}">
          <span><button class="fp-ckb" data-fp-trsel="${esc(r.id)}">${tSel.has(r.id) ? "✓" : ""}</button></span>
          <span>${img(r.id, "yieldImage", plantImg(d))}</span>
          <span class="row" style="flex-wrap:nowrap">${dirty ? `<span title="แก้แล้ว ยังไม่บันทึก" style="color:var(--td9b46a, #d9b46a)">●</span>` : ""}<input data-fp-tc="${esc(r.id)}:name" value="${esc(d.name)}" maxlength="30" style="flex:1;min-width:0">${dupSeed(d) ? `<span class="fp-badge bad" title="พืชอื่นใช้เมล็ดเดียวกัน">⚠ ซ้ำ</span>` : ""}</span>
          <span>${(() => { const gp = (F().gamePlants || []).find((g) => g.id === r.id); return gp ? `<span class="fp-size" title="ขนาดตามตัวเกม แก้ไม่ได้ · กระถางที่ตั้งช่องขนาดนี้ไว้เท่านั้นที่ปลูกได้">${SIZE_TH[gp.size] || gp.size}</span>` : `<select data-fp-tc="${esc(r.id)}:size" title="กระถางที่ตั้งช่องขนาดนี้ไว้เท่านั้นที่ปลูกได้">${SIZES.map((z) => `<option value="${z}" ${d.size === z ? "selected" : ""}>${SIZE_TH[z]}</option>`).join("")}</select>`; })()}</span>
          <span class="row">${(() => { const ss = stageSec(d), u = tGrowU[r.id] || unitOf(ss); return `<input type="number" min="0" step="1" data-fp-tc="${esc(r.id)}:grow" value="${u === "min" ? Math.round(ss / 60) : ss}" style="width:60px">${unitSel(`data-fp-tc="${esc(r.id)}:growu"`, u)}`; })()}</span>
          <span class="row">${d.yields.length ? `<span class="muted" title="กรอก 3 = สุ่ม 1–3 ชิ้น">สุ่ม</span><input type="number" min="0" data-fp-tc="${esc(r.id)}:ymax" value="${esc(y.max)}" style="width:56px"><span class="muted">ชิ้น</span>` : `<span class="muted">ยังไม่ได้ตั้งค่า</span>`}</span>
          <span class="row" style="flex-wrap:nowrap"><button class="btn ${open ? "gold" : "alt"} mini" data-fp-trow="${esc(r.id)}">${open ? "▾" : "▸"} ตั้งค่าขั้นสูง</button><button class="btn blue mini" data-fp-tlbl="${esc(r.id)}" title="ดูป้ายของพืชนี้ในเกม (ย่อหน้าต่าง)">🏷️ ป้าย</button></span>
        </div>${open && typeDraft ? `<div class="fp-texp">${typeBody(typeDraft)}
          <div class="row"><span style="flex:1"></span>
          <button class="btn bad" data-fp-a="typeDelete" data-id="${esc(r.id)}" data-confirm="ลบค่าที่ตั้งของ${esc(d.name)}? ต้นที่ปลูกอยู่ของชนิดนี้จะหายไปด้วย (ไอเท็มในกระเป๋ายังอยู่)">🗑️ ลบค่าที่ตั้งของพืชนี้</button></div></div>` : ""}`;
    };
    const bulk = tSel.size ? `<div class="fp-bulk"><b>✔ เลือก ${tSel.size} ชนิด</b><span class="muted">ใส่ค่าเดียวกันให้ทุกแถวที่ติ๊ก (ช่องว่าง = ไม่เปลี่ยน):</span>
        <label>เวลาโตต่อขั้น <input type="number" min="0" id="fp-bk-grow" style="width:64px"> ${unitSel(`id="fp-bk-growu"`, bkGrowU)}</label><label>ผลผลิตสูงสุด <input type="number" min="0" id="fp-bk-ymax" style="width:56px"></label>
        <label>คืนเมล็ด <input type="number" min="0" max="100" id="fp-bk-seed" style="width:56px"> %</label><label>ปลูกได้/คน <input type="number" min="0" id="fp-bk-max" style="width:56px"></label>
        <button class="btn gold mini" data-fp-bulkapply="1">✅ ใส่ให้แถวที่ติ๊ก</button><button class="btn alt mini" data-fp-bulkclear="1">ยกเลิกเลือก</button></div>` : "";
    const bySize = !bySizeOn ? "" : `<div class="fp-bulk"><b>📏 ตั้งค่าตามขนาด</b><span class="muted">ใส่ครั้งเดียวต่อขนาด พืช${tSel.size ? `ที่ติ๊ก (${tSel.size})` : "ทุกชนิดในตาราง"}จะได้ค่าตามขนาดของตัวเอง · ช่องว่าง = ไม่เปลี่ยน</span>
        ${SIZES.map((z) => `<label>${SIZE_TH[z]} · เวลาโตต่อขั้น <input type="number" min="0" id="fp-bs-grow-${z}" style="width:60px"> ${unitSel(`id="fp-bs-growu-${z}"`, "sec")} · ผลผลิตสูงสุด <input type="number" min="0" id="fp-bs-max-${z}" style="width:52px"></label>`).join("")}
        <button class="btn gold mini" data-fp-bsapply="1">✅ ใส่ตามขนาด</button><button class="btn alt mini" data-fp-bysize="1">ปิด</button></div>`;
    return `<div class="box"><div class="row" style="margin-bottom:6px"><span style="flex:1"></span><button class="btn ${bySizeOn ? "gold" : "alt"} mini" data-fp-bysize="1">📏 ตั้งค่าตามขนาด</button></div>${bySize}${bulk}
      <div class="fp-ttable"><div class="fp-trow head"><span><button class="fp-ckb" data-fp-trselall="1">${all ? "✓" : ""}</button></span><span>รูป</span><span>พืช</span><span>ขนาด</span><span>เวลาโตต่อขั้น</span><span>ผลผลิตสูงสุด</span><span></span></div>
        ${rows.map(row).join("") || `<div class="muted" style="padding:12px">ยังไม่มีพืชที่อนุญาตให้ปลูก · ไปที่ 🃏 การ์ด แล้วอนุญาตพืชก่อน</div>`}</div>
      <div class="muted">ติ๊กหลายแถว แล้วใช้แถบสีทองด้านบนใส่ค่าทีเดียว · ช่องรูปกดแล้วเปิดตารางรูป · ▸ ตั้งค่าขั้นสูง = ไอเท็ม เก็บเกี่ยว ขั้นการโต และป้าย · เวลาแต่ละขั้นแบ่งจาก "เวลาโตทั้งหมด" ตามสัดส่วน</div></div>
      <div class="fp-savebar"><span class="muted">${nDirty ? `แก้ไขแล้ว ${nDirty} ชนิด (ยังไม่บันทึก)` : "ยังไม่มีอะไรแก้"}</span><span style="flex:1"></span>
        <button class="btn alt" data-fp-treset="1" ${nDirty ? "" : "disabled"}>ยกเลิก</button><button class="btn gold" data-fp-tsave="1" ${nDirty ? "" : "disabled"}>💾 บันทึกทั้งหมด</button></div>`;
  }
  // ---- 🏪 ขายเมล็ดในร้านค้า: เลือกร้าน (ค้นหาได้) แล้วติ๊กพืช + ราคา ----
  // v2.6.0 shopMode "buy" = ร้านรับซื้อผลผลิต (sh.buy) · "sell" = ร้านขายเมล็ด (sh.stock) · r.id = ไอเท็มของแถว
  const isBuy = () => shopMode === "buy";
  function shopItems() {
    const types = F().types.filter((t) => t.enabled);
    if (!isBuy()) return types.filter((t) => t.seed).map((t) => ({ t, id: t.seed }));
    const seen = new Set(), out = [];
    for (const t of types) for (const y of t.yields || []) if (y.itemId && !seen.has(y.itemId)) { seen.add(y.itemId); out.push({ t, id: y.itemId }); }
    return out;
  }
  const itemLabel = (id) => { const it = (F().items || []).find((x) => x.id === id); return it ? it.label : id; };
  function shopRows(sh) {
    return shopItems().map(({ t, id }) => {
      const line = ((sh && (isBuy() ? sh.buy : sh.stock)) || []).find((x) => x.itemId === id);
      const d = shopDraft[id];
      const sell = d ? d.sell : !!line, price = d ? d.price : line ? line.price : 10;
      return { t, id, line, sell, price, changed: !!d && (d.sell !== !!line || (d.sell && Number(d.price) !== Number(line ? line.price : NaN))) };
    });
  }
  const canBuy = () => (F().shops || []).some((x) => Array.isArray(x.buy));
  function shopSection() {
    const shops = F().shops;
    if (!shops) return `<div class="box"><h3>🏪 ขายเมล็ดในร้านค้า</h3><div class="fp-warn">อัปเดต Portkey_Bag เป็น v1.4.1 เพื่อวางขายเมล็ดจากหน้านี้</div></div>`;
    if (!shops.length) return `<div class="box"><h3>🏪 ขายเมล็ดในร้านค้า</h3><div class="muted">ยังไม่มีร้านค้า (สร้างร้านในแท็บกระเป๋า › ร้านค้า)</div></div>`;
    if (!shopSel || !shops.some((x) => x.id === shopSel)) shopSel = shops[0].id;
    // v2.4.0 แท็บ ภาพรวมทุกร้าน / ขายเมล็ด
    const modes = `<div class="row fp-shmodes"><h3 style="margin:0">🏪 ร้านค้า</h3>${[["all", "📋 ภาพรวมทุกร้าน"], ["sell", "🌱 ขายเมล็ด (ผู้เล่นซื้อ)"], ...(canBuy() ? [["buy", "🧺 รับซื้อผลผลิต (ผู้เล่นขาย)"]] : [])].map(([k, t]) => `<button class="pill big ${shopMode === k ? "on" : ""}" data-fp-shmode="${k}">${t}</button>`).join("")}</div>`;
    if (shopMode === "all") {
      const types = F().types.filter((t) => t.enabled && t.seed && qFit(t.name) && (!sizeFilter || t.size === sizeFilter));
      const priceOf = (sh, t) => { const l = (sh.stock || []).find((x) => x.itemId === t.seed); return l ? Number(l.price) : null; };
      const buyOf = (sh, t) => { const ids = (t.yields || []).map((y) => y.itemId); const l = (sh.buy || []).find((x) => ids.includes(x.itemId)); return l ? Number(l.price) : null; };
      const cols = shops.filter((sh) => !onlySelling || types.some((t) => priceOf(sh, t) !== null || buyOf(sh, t) !== null));
      const head = `<div class="fp-mxrow head" style="grid-template-columns:220px repeat(${Math.max(1, cols.length)},minmax(90px,1fr))"><span>⚖️ = ราคาเท่ากันทุกร้าน · พืช</span>${cols.map((sh) => `<span>${types.some((t) => priceOf(sh, t) !== null || buyOf(sh, t) !== null) ? "🔓" : "🔒"} ${esc(sh.name)}</span>`).join("")}</div>`;
      const rowsH = types.map((t, i) => {
        const ps = cols.map((sh) => priceOf(sh, t)), sold = ps.filter((x) => x !== null), same = sold.length > 1 && sold.every((x) => x === sold[0]);
        return `<div class="fp-mxrow ${i % 2 ? "odd" : ""}" style="grid-template-columns:220px repeat(${Math.max(1, cols.length)},minmax(90px,1fr))"><span>${same ? "⚖️ " : ""}${esc(t.name)} <small class="muted">(${SIZE_TH[t.size]})</small></span>
          ${cols.map((sh, j) => `<button class="fp-mxcell ${ps[j] === null && buyOf(sh, t) === null ? "none" : ""}" data-fp-mxcell="${esc(sh.id)}" title="คลิกเพื่อไปแก้ร้านนี้">${ps[j] === null && buyOf(sh, t) === null ? "—" : `${ps[j] === null ? "" : `🌱 ${esc(ps[j])}`}${buyOf(sh, t) === null ? "" : `${ps[j] === null ? "" : "<br>"}🧺 ${esc(buyOf(sh, t))}`}`}</button>`).join("")}</div>`;
      }).join("");
      return `<div class="box">${modes}
        <div class="row"><button class="pill ${onlySelling ? "on" : ""}" data-fp-onlysell="1">${onlySelling ? "✓" : ""} เฉพาะร้านที่ขายหรือรับซื้อ</button><span class="muted">🌱 = ราคาขายเมล็ด · 🧺 = ราคารับซื้อผลผลิต · — = ไม่มี · คลิกช่องเพื่อไปแก้ร้านนั้น</span></div>
        <div class="fp-mx">${head}${rowsH || `<div class="muted" style="padding:10px">ยังไม่มีพืชที่อนุญาตให้ปลูก</div>`}</div>
        ${canBuy() ? "" : `<div class="muted">🧺 รับซื้อผลผลิต (ผู้เล่นขายให้ร้าน) ต้องอัปเดต Portkey_Bag เป็น v1.6.0 ก่อน</div>`}</div>`;
    }
    const sh = shops.find((x) => x.id === shopSel), cur = F().currency || "";
    const rows = shopRows(sh), nCh = rows.filter((r) => r.changed).length, q = shopQ.toLowerCase();
    return `<div class="box">${modes}
      <div class="row"><span>ร้าน</span><div class="fp-sdd">
        <button class="fp-sddb" data-fp-shopdd="1">${esc(sh.name)} <span class="muted">· ${isBuy() ? "รับซื้ออยู่" : "ขายเมล็ดอยู่"} ${rows.filter((r) => r.line).length} อย่าง</span><span class="car">▾</span></button>
        ${shopDD ? `<div class="fp-sddl"><input id="fp-shopq" placeholder="🔍 ค้นหาร้าน" value="${esc(shopQ)}" autocomplete="off">
          ${shops.map((x) => `<button class="fp-sddo ${x.id === shopSel ? "on" : ""}" data-fp-shopsel="${esc(x.id)}" ${q && !x.name.toLowerCase().includes(q) ? 'style="display:none"' : ""}>${esc(x.name)}</button>`).join("")}<div class="muted fp-sddnone" style="padding:6px;${shops.some((x) => !q || x.name.toLowerCase().includes(q)) ? "display:none" : ""}">ไม่พบร้าน</div></div>` : ""}
      </div><span class="muted">${isBuy() ? "เลือกร้านก่อน แล้วติ๊กผลผลิตที่ร้านจะรับซื้อ" : "เลือกร้านก่อน แล้วติ๊กพืชที่จะขาย"}</span></div>
      <table class="fp-shopt"><tr><th style="width:60px">${isBuy() ? "รับซื้อ" : "ขาย"}</th><th>${isBuy() ? "ผลผลิต" : "เมล็ด"}</th><th style="width:150px">ราคา (${esc(cur)})</th><th>ตอนนี้</th></tr>
        ${rows.map((r) => `<tr class="${r.changed ? "chg" : ""}"><td><input type="checkbox" data-fp-ssell="${esc(r.id)}" ${r.sell ? "checked" : ""}></td>
          <td>${isBuy() ? `${yieldImg(r.t) ? `<img class="fp-mini" src="${esc(imgUrl(yieldImg(r.t)))}" alt="">` : "🧺"} ${esc(itemLabel(r.id))} <small class="muted">(${esc(r.t.name)})</small>` : `${seedImg(r.t) ? `<img class="fp-mini" src="${esc(imgUrl(seedImg(r.t)))}" alt="">` : "🌱"} เมล็ด${esc(r.t.name)} <small class="muted">(${SIZE_TH[r.t.size]})</small>`}</td>
          <td><input type="number" min="0" data-fp-sprice="${esc(r.id)}" value="${esc(r.price)}" ${r.sell ? "" : "disabled"} style="width:90px"></td>
          <td>${r.line ? `<span class="ok">${isBuy() ? "รับซื้ออยู่" : "ขายอยู่"} ${esc(r.line.price)}</span>` : `<span class="muted">${isBuy() ? "ยังไม่รับซื้อ" : "ยังไม่ขาย"}</span>`}</td></tr>`).join("") || `<tr><td colspan="4" class="muted">${isBuy() ? "ยังไม่มีผลผลิตของพืชที่อนุญาตให้ปลูก" : "ยังไม่มีพืชที่อนุญาตให้ปลูก"}</td></tr>`}</table>
      <div class="row"><button class="btn alt mini" data-fp-sall="1">ติ๊กทั้งหมด</button><button class="btn alt mini" data-fp-snone="1">ไม่ติ๊กเลย</button>
        <label>ราคาเดียวกันทุกอันที่ติ๊ก <input type="number" min="0" id="fp-sbulk" style="width:80px"></label><button class="btn alt mini" data-fp-sbulkset="1">ใส่ราคา</button>
        <span style="flex:1"></span>${nCh ? `<span class="fp-chg">แก้ไข ${nCh} รายการ</span>` : ""}
        <button class="btn alt" data-fp-sreset="1" ${nCh ? "" : "disabled"}>ยกเลิก</button><button class="btn gold" data-fp-ssave="1" ${nCh ? "" : "disabled"}>บันทึกร้านนี้</button></div></div>`;
  }
  // รูปในตาราง: เลือกเสร็จแล้วกลับไปแก้แถวที่กางอยู่
  function imgDone() { if (!imgRow) return; imgRow = ""; typeDraft = openRow ? tDraft(openRow) : null; typeUnits = openRow ? tUnits[openRow] : []; }
  function openType(id) {
    const t = F().types.find((x) => x.id === id); if (!t) return;
    typeDraft = clone(t);
    typeUnits = typeDraft.stages.map((s) => unitOf(s.sec));
    rerender();
  }
  const defSeed = (d) => "seed_" + d.id;

  // v2.8.0 เลือกโมเดลของขั้นในหน้าต่างแยก (เดิมเป็นดรอปดาวน์ในการ์ดขั้น) · เลือกพืชในเกมแล้วยังใส่โมเดลให้อัตโนมัติเหมือนเดิม
  let mPick = -1, mQ = "";
  function modelWindow(d, fam) {
    const cur = d.stages[mPick].model || "", n = d.stages.length, q = mQ.trim().toLowerCase();
    const famList = fam ? fam.stages.filter(Boolean) : [];
    const all = [...new Set([...G().families.flatMap((f) => f.stages.filter(Boolean)), ...G().meshes])];
    const hit = (x) => !q || shortName(x).toLowerCase().includes(q) || x.toLowerCase().includes(q);
    const famImg = (x) => { const fm = G().families.find((f) => f.stages.includes(x)); const g = fm && (F().gamePlants || []).find((p) => p.key === fm.key); return g && g.image ? imgUrl(g.image) : ""; };
    const item = (x) => { const im = famImg(x); return `<div class="fp-mitem ${x === cur ? "on" : ""}"><button class="fp-mpic" data-fp-mset="${esc(x)}" title="${esc(x)}">${im ? `<img src="${esc(im)}" alt="">` : "🧩"}</button><button class="fp-mname" data-fp-mset="${esc(x)}" title="${esc(x)}">${x === cur ? "✓ " : ""}${esc(shortName(x))}</button><button class="btn blue mini" data-fp-mprev="${esc(x)}" title="ดูโมเดลนี้ในเกม (ย่อหน้าต่าง)">👁</button></div>`; };   // v2.8.0 รูปไอเท็มของพืช + ดูในเกม
    const fl = famList.filter(hit), ot = all.filter((x) => !famList.includes(x) && hit(x));
    return `<div class="fp-modal"><div class="fp-win" style="width:min(720px,94%)">
      <header><h2>🧩 เลือกโมเดล · ${mPick === n - 1 ? "โตเต็มที่" : `ขั้น ${mPick + 1}`}</h2><button class="x" data-fp-mclose="1">&times;</button></header>
      <div class="col" style="padding:12px 14px;gap:10px;overflow:auto">
        <input id="fp-mq" class="fp-search" placeholder="🔍 ค้นชื่อโมเดล" value="${esc(mQ)}" autocomplete="off">
        <button class="fp-mitem ${!cur ? "on" : ""}" data-fp-mset="">${!cur ? "✓ " : ""}(ไม่มี: ใช้ขั้นก่อนหน้า)</button>
        ${fam ? `<b class="fp-mgrp">🌿 ${esc(fam.th)} (โมเดลของพืชนี้)</b><div class="fp-mlist">${fl.map(item).join("") || `<span class="muted">ไม่พบ</span>`}</div>` : ""}
        <b class="fp-mgrp">อื่น ๆ</b><div class="fp-mlist">${ot.map(item).join("") || `<span class="muted">ไม่พบ</span>`}</div>
        <div class="row"><span class="muted" style="flex:1">เลือกพืชจากในเกมแล้ว โมเดลทุกขั้นจะใส่ให้อัตโนมัติ · ที่นี่ใช้เปลี่ยนเองทีละขั้น</span><button class="btn alt" data-fp-mclose="1">ปิด</button></div>
      </div></div></div>`;
  }
  const evMine = new Set();   // v2.8.0 พืชที่กด "มีเหตุการณ์" ไว้ (ยังไม่ได้กรอก)
  const fxMine = new Set();   // v2.8.0 พืชที่กด "ตั้งเฉพาะพืชนี้" ไว้ (ยังไม่ได้ตั้งอะไร)
  const fxIsDef = (d) => !d.harvestClip && !Object.values(d.fxSets || {}).some(Boolean) && !Object.values(d.plantSets || {}).some(Boolean) && !d.hvMsg && !d.hvAnim && !d.noSteal;
  function typeBody(d) {
    const fxDef = !!d.fxDef || (!fxMine.has(d.id) && fxIsDef(d));   // v2.8.0 fxDef = เลือกใช้ค่ากลาง (ค่าเฉพาะยังเก็บไว้)
    const evOn = !d.evOff && (evMine.has(d.id) || !!d.hvMsg || !!d.hvAnim);   // v2.8.0 มี/ไม่มีเหตุการณ์พิเศษ
    const fam = famOf(d.gameKey);
    const n = d.stages.length;
    const total = d.stages.slice(0, n - 1).reduce((a, s) => a + (Number(s.sec) || 0), 0);
    const stage = (s, i) => `<div class="fp-stage"><div class="row"><b style="flex:1">${i === n - 1 ? "โตเต็มที่" : `ขั้น ${i + 1}`}</b><button class="btn blue mini" data-fp-prev1="${i}" title="ดูขั้นนี้ในเกม (ย่อหน้าต่าง)">👁</button></div>
      <button class="btn alt fp-mbtn" data-fp-mpick="${i}" title="${esc(s.model || "ไม่มีโมเดล: ใช้ขั้นก่อนหน้า")}">🧩 ${esc(s.model ? shortName(s.model) : "(ใช้ขั้นก่อนหน้า)")}</button></div>`;   // v2.8.0 เหลือชื่อขั้น + 👁 + เลือกโมเดล · เวลาตั้งที่แถว
    const lbl = d.label || { frame: "", image: "" };
    const frame = lbl.frame || "";
    const yields = d.yields.map((y, i) => `<div class="row">${pic(itemImg(y.itemId))}${itemSel(`data-fp-y="${i}:itemId"`, y.itemId, "", "yields")}<span title="กรอกจำนวนสูงสุด ระบบสุ่มให้ตั้งแต่ 1 ถึงเลขนี้ (กรอก 3 = สุ่ม 1–3 ชิ้น)">สุ่ม</span><input type="number" min="0" data-fp-y="${i}:max" value="${y.max}" style="width:60px" title="กรอก 3 = สุ่ม 1–3 ชิ้น"><span>ชิ้น</span><span title="โอกาสที่จะได้ผลผลิตแถวนี้ต่อการเก็บ 1 ครั้ง (100 = ได้ทุกครั้ง)">โอกาส</span><input type="number" min="0" max="100" data-fp-y="${i}:pct" value="${y.pct ?? 100}" style="width:56px"><span>%</span><button class="btn bad mini" data-fp-ydel="${i}">×</button></div>`).join("");
    return `${mPick >= 0 && d.stages[mPick] ? modelWindow(d, fam) : ""}<div class="fp-tbody">
        <div class="box fp-full"><h3>โมเดลแต่ละขั้น (ดึงจากเกม)</h3>
          <div class="fp-stages" style="grid-template-columns:repeat(${Math.min(5, n)},minmax(0,1fr))">${d.stages.map(stage).join("")}</div>
          <div class="row">${(() => { const ss = stageSec(d), u = tGrowU[d.id] || unitOf(ss); return `<label>⏱ เวลาโตต่อขั้น <input type="number" min="0" step="1" data-fp-tc="${esc(d.id)}:grow" value="${u === "min" ? Math.round(ss / 60) : ss}" style="width:64px"></label>${unitSel(`data-fp-tc="${esc(d.id)}:growu"`, u)}`; })()}<span class="muted">ทุกขั้นใช้เวลาเท่ากัน · รวม ${fmtSec(total)} · ช่องเดียวกับคอลัมน์ "เวลาโตต่อขั้น" ในแถว</span><span style="flex:1"></span><button class="btn blue" data-fp-prevgrow="1">▶ ดูการเติบโต ขั้นละ 2 วิ (ย่อหน้าต่าง)</button></div></div>
        <div class="box fp-full"><h3>การปลูก</h3><div class="fp-g2 fp-plantg">
          <div class="col"><label>ไอเท็มเมล็ด (ใช้ปลูก)</label>${catPills("seed")}<div class="row">${pic(seedImg(d))}${itemSel(`data-fp-t="seed"`, d.seed, "(ไม่มีเมล็ด = ปลูกไม่ได้)", "seed")}${d.seed !== defSeed(d) && items().some((i) => i.id === defSeed(d)) ? `<button class="btn alt mini" data-fp-seeddef="1" title="กลับไปใช้เมล็ดที่ระบบสร้างให้">↺ ค่าตั้งต้น</button>` : ""}${dupSeed(d) ? `<span class="fp-badge bad" title="พืชอื่นใช้เมล็ดนี้อยู่ ปลูกแล้วระบบจะเลือกพืชแรกที่เจอ">⚠ ซ้ำ</span>` : ""}</div>
            
            <div class="row"><label>ได้เมล็ดคืน <input type="number" min="0" max="100" data-fp-t="seedReturnPct" value="${esc(d.seedReturnPct)}" style="width:60px"> %</label></div>
            <div class="row"><span class="muted">ปลูกได้ต่อคน</span><button class="pill ${!Number(d.maxPerPlayer) ? "on" : ""}" data-fp-unlim="1">♾️ ไม่จำกัด</button><button class="pill ${Number(d.maxPerPlayer) ? "on" : ""}" data-fp-unlim="0">จำกัด</button>${Number(d.maxPerPlayer) ? `<input type="number" min="1" data-fp-t="maxPerPlayer" value="${esc(d.maxPerPlayer)}" style="width:60px"> ต้น` : ""}</div>
            <div class="row"><span class="muted">เวลาที่ปลูกได้</span><button class="pill ${!d.night ? "on" : ""}" data-fp-night="0">ทั้งวัน</button><button class="pill ${d.night ? "on" : ""}" data-fp-night="1">🌙 กลางคืน 18:00-06:00</button></div>
            <div class="row"><span class="muted">✍️ ลากเส้นรูนก่อนปลูก</span><button class="pill ${!d.noRune ? "on" : ""}" data-fp-norune="0">ตามหน้าตั้งค่า</button><button class="pill ${d.noRune ? "on" : ""}" data-fp-norune="1">ไม่ต้องลาก</button></div>
            <div class="row"><span class="muted">💧 ต้องรดน้ำ</span><button class="pill ${!(d.water && d.water.on) ? "on" : ""}" data-fp-water="0">ไม่ต้อง</button><button class="pill ${d.water && d.water.on ? "on" : ""}" data-fp-water="1">ต้องรด</button>${d.water && d.water.on ? `ทุก <input type="number" min="1" max="600" data-fp-tw="every" value="${esc(d.water.every)}" style="width:52px"> นาที · ให้เวลารด <input type="number" min="1" max="600" data-fp-tw="win" value="${esc(d.water.win)}" style="width:52px"> นาที` : ""}</div>
            ${d.water && d.water.on ? `<div class="row"><span class="muted">เจ้าของรดได้ด้วยกด F ที่กระถาง หรือร่ายคาถา Aguamenti ใส่ต้น · ไม่รดภายในเวลา = ต้นตาย (ทั้งต้นที่โตอยู่และสุกแล้ว) · ออกเกม = รดไม่ได้</span></div>` : ""}
          </div>
          <div class="col"><b>🧺 ผลผลิตตอนเก็บ</b><span class="muted">แถวแรก = ผลผลิตหลัก</span>${catPills("yields")}
          ${yields || `<span class="muted">ยังไม่มีผลผลิต</span>`}
          <div class="row">${d.yields.length < 8 ? `<button class="btn alt mini" data-fp-yadd="1">➕ เพิ่มผลผลิต</button>` : ""}<span class="muted">${d.yields.length}/8 ชนิด</span></div>
          </div>
        </div></div>
          <div class="box fp-fxwide"><h3>เอฟเฟกต์และแจ้งเตือนตอนเก็บ</h3>
            <div class="row"><button class="pill ${fxDef ? "on" : ""}" data-fp-fxmode="def">⚙️ ใช้ค่ากลาง</button><button class="pill ${!fxDef ? "on" : ""}" data-fp-fxmode="mine">✏️ ตั้งเฉพาะพืชนี้</button>
              ${fxDef ? "" : `<span class="muted">กด ⚙️ ใช้ค่ากลาง ได้ทุกเมื่อ ค่าที่ตั้งไว้ตรงนี้จะถูกจำไว้ กลับมากด ✏️ อีกครั้งก็ได้ค่าเดิม</span>`}</div>
            ${fxDef ? `<div class="fp-defwarn">${fxIsDef(d) ? "⚠️ ยังไม่ได้ตั้งค่าสำหรับพืชนี้ ระบบจะใช้การตั้งค่ากลางให้อัตโนมัติ" : "⚙️ พืชนี้ใช้การตั้งค่ากลางอยู่ · ค่าที่ตั้งเฉพาะไว้ยังเก็บไว้ กด ✏️ ตั้งเฉพาะพืชนี้ เพื่อกลับไปใช้"} <span class="muted">(⚙️ ตั้งค่าฟาร์ม › 🧺 เก็บเกี่ยว และ 🫖 บัวรดน้ำ)</span></div>` : ""}
            ${fxDef ? "" : `<div class="col fp-fxmine">
            <div class="fp-fxcols">
            <div class="col fp-zone"><b>🌱 ชุดท่าตอนปลูก</b>
              ${psOneSel(d)}
              <div class="muted">เลือกได้ 1 ชุด · ชนิดอื่นที่ไม่ได้เลือกใช้ตามค่ากลาง = ชุดของบัวรดน้ำ (⚙️ ตั้งค่าฟาร์ม › 🫖 บัวรดน้ำ หรือบัวเฉพาะแม่แบบ) · 📦 ของโผล่ขึ้นที่กระถาง · 🧩 ชุดรวม = ใช้แทนช่องแยกทั้งหมด</div></div>
            <div class="col fp-fxright">
            <div class="col fp-zone"><b>🧺 ชุดท่าตอนเก็บ</b>
              ${fxOneSel(d)}
              <div class="muted">เลือกได้ 1 ชุด · ชนิดอื่นที่ไม่ได้เลือกใช้ตามค่ากลาง (⚙️ ตั้งค่าฟาร์ม › 🧺 เก็บเกี่ยว) · 🩸 สถานะเริ่มหลังเก็บเสร็จ · 🧩 ชุดรวม = ใช้แทนทุกชนิด</div></div>
            <div class="col fp-zone"><b>🎁 เหตุการณ์พิเศษตอนเก็บ</b>
              <div class="row"><button class="pill ${!evOn ? "on" : ""}" data-fp-evmode="off">ไม่มี</button><button class="pill ${evOn ? "on" : ""}" data-fp-evmode="on">มีเหตุการณ์</button></div>
              ${evOn ? `<label>💬 ข้อความพิเศษตอนเก็บ</label><input data-fp-t="hvMsg" value="${esc(d.hvMsg || "")}" maxlength="80" placeholder="(เว้นว่าง = ไม่ขึ้น) เช่น มันกรีดร้องใส่หูคุณ!">
              <label>🎬 ท่าตอนเกิดเหตุการณ์ (เล่นหลังเก็บเสร็จ)</label><div class="row" style="flex-wrap:nowrap">${fxSetSel(`data-fp-t="hvAnim"`, "anim", d.hvAnim, false)}${editSet("anim")}</div>` : ""}
              <label>🚨 แจ้งเจ้าของเมื่อถูกขโมย</label><div class="row"><button class="pill ${!d.noSteal ? "on" : ""}" data-fp-nosteal="0">ตามค่ากลาง (แจ้ง)</button><button class="pill ${d.noSteal ? "on" : ""}" data-fp-nosteal="1">ไม่แจ้งสำหรับพืชนี้</button></div>
              <div class="muted">เช่น พืชราคาถูกที่ปลูกเยอะ ไม่ต้องแจ้งทุกครั้ง</div></div></div></div></div>`}</div>
        <div class="fp-g2">

          <div class="box" id="fp-lblbox"><h3>หน้าตาป้าย · เลือกกรอบ</h3>
            <div class="row"><button class="pill ${!frame ? "on" : ""}" data-fp-frame="">ตามตั้งค่าฟาร์ม</button>${FRAME_TH.map(([k, t]) => `<button class="pill ${frame === k ? "on" : ""}" data-fp-frame="${k}">${t}</button>`).join("")}</div>
            ${frame === "image" ? `<div class="col"><label>รูปกรอบป้าย</label>${imgField("label", lbl.image)}
              <div class="muted">ใส่รูปเอง: วางไฟล์ในโฟลเดอร์ <b>Portkey_Bag\\ui\\img\\signs</b> (แนะนำกว้างไม่เกิน 512px) แล้วกด 🔄 โหลดรูปใหม่ในหน้าต่างเลือกรูป</div></div>` : ""}
            <div class="fp-prev">${labelPreview(d)}</div></div>
        </div>
      </div>
    `;
  }
  function labelPreview(d) {
    const frame = (d.label && d.label.frame) || F().settings.frame || "game";
    // v3.10.0 แบบถังหมัก: รูปนิ่งของป้าย (ในเกมแถบชมพูจะไหลขึ้นตามเวลา และพร้อมเก็บจะมีไฟชมพู)
    if (frame === "magic") return `<div class="fp-scene"><div class="fp-mg"><div class="dia"><img class="fr" src="${BASE}img/magic-grow.png" alt=""><div class="pic">${plantImg(d) ? `<img src="${esc(imgUrl(plantImg(d)))}" alt="">` : `<b>${esc(d.name.slice(0, 1))}</b>`}</div></div><div class="t">3m 33s</div><div class="nm">${esc(d.name)}</div></div></div>`;
    // v3.5.0 หน้าตาเดียวกับป้ายในเกม (labels.js / labels.css แบบ game): ข้าวหลามตัดเทาเข้ม ขอบทอง · เวลาในกรอบ · ชื่อใต้กรอบ
    if (frame === "game") return `<div class="fp-scene"><div class="fp-gl"><div class="dia"><div class="in"></div><div class="pic">${plantImg(d) ? `<img src="${esc(imgUrl(plantImg(d)))}" alt="">` : `<b>${esc(d.name.slice(0, 1))}</b>`}</div><div class="t">3m 33s</div><div class="orn"><i></i><b></b><i></i></div></div><div class="nm">${esc(d.name)}</div></div></div>`;
    const bg = frame === "image" && d.label.image ? `background-image:url('${esc(imgUrl(d.label.image))}')` : "";
    return `<div class="fp-scene"><div class="fp-pl ${frame}" style="${bg}"><div class="n">${esc(d.name)}</div><div class="bar"><i style="width:45%"></i></div><div class="s"><span>45%</span><span>3m 33s</span></div></div></div>`;
  }


  // =====================================================================
  // 🪴 กำหนดจุดปลูก v2.1.0: ทำในเกมทั้งหมด (1 เลือกกระถาง › 2 ช่องปลูก › 3 ลากพืช) · หน้านี้เป็นรายการ + ภาพรวม
  // =====================================================================
  function selectPoint(id) { ptSel = id; tplName = ""; }
  // ภาพมุมบน (ดูอย่างเดียว): ช่องทุกขนาดของจุดนี้
  function topView(pt) {
    const R = 99, all = SIZES.flatMap((z) => (pt.slots[z] || []).map((s) => ({ s, z })));
    const scale = 80 / Math.max(35, ...all.map(({ s }) => Math.max(Math.abs(s.r), Math.abs(s.f)) + 12));
    const dot = { s: 14, m: 20, l: 28 };
    // v2.6.1 กริดสี่เหลี่ยมแบบหน้าจำลอง (เดิมเป็นวงกลมกระถาง)
    return `<div class="fp-gridv"><div class="fp-top2">${all.map(({ s, z }, i) => `<i class="z${z}" style="left:${R + s.r * scale - dot[z] / 2}px;top:${R - s.f * scale - dot[z] / 2}px;width:${dot[z]}px;height:${dot[z]}px"></i>`).join("")}
      <span class="fp-front">▲ หน้า</span></div><div class="fp-gridcap">มุมมองจากด้านบน</div></div>`;
  }
  function setupBtn(step, label, cls, pt) {
    return `<button class="btn ${cls}" data-fp-setup="${step}" ${pt ? `data-id="${esc(pt.id)}"` : ""}>${label}</button>`;
  }
  // v2.3.0 🪴 จุดปลูก: รายการอย่างเดียว · วาร์ปดู / ย้ายมาที่นี่ / ลบ
  // v2.4.0 🪴 จุดปลูก ตามหน้าจำลอง: ค้นหา + ตัวกรอง + พื้นที่ · ติ๊กหลายจุดแล้วทำพร้อมกัน · เรียงตามระยะใกล้ตัว
  let ptQ = "", ptF = "", ptArea = "*", ptSort = "near", ptPick = new Set(), ptMenu = "";
  const distM = (pt) => { const me = F().me, b = pt.base; return me && b && (me.areaId || "Overland") === (b.areaId || "Overland") ? Math.round(Math.hypot(me.x - b.x, me.y - b.y, me.z - b.z) / 100) : null; };
  const nSlots = (pt) => SIZES.reduce((a, z) => a + (pt.slots[z] || []).length, 0);
  function pointsPage() {
    const f = F(), all = f.points.filter((x) => !x.temp), tpls = f.templates || [];
    if (pendingPt && all.some((x) => x.id === pendingPt)) { ptSel = pendingPt; ptQ = ""; ptF = ""; ptArea = "*"; pendingPt = ""; }
    const isPot = (pt) => !!(pt.propId || pt.model);
    const FILT = { "": () => true, pot: isPot, nopot: (pt) => !isPot(pt), used: (pt) => pt.used > 0, free: (pt) => !pt.used, paused: (pt) => !!pt.paused, bad: (pt) => !pt.base };
    const areas = [...new Set(all.map((x) => x.area || "").filter(Boolean))].sort();
    const q = ptQ.toLowerCase();
    const fitQ = (pt) => (!q || `${pt.name} ${pt.area || ""}`.toLowerCase().includes(q)) && (ptArea === "*" || (pt.area || "") === ptArea);
    const list = all.filter((pt) => fitQ(pt) && FILT[ptF](pt));
    const SORTS = { near: (a, b) => (distM(a) ?? 1e9) - (distM(b) ?? 1e9), name: (a, b) => a.name.localeCompare(b.name, "th"), used: (a, b) => b.used - a.used, bad: (a, b) => (a.base ? 1 : 0) - (b.base ? 1 : 0) };
    list.sort(SORTS[ptSort] || SORTS.near);
    for (const id of [...ptPick]) if (!all.some((x) => x.id === id)) ptPick.delete(id);
    const cnt = (k) => all.filter((pt) => fitQ(pt) && FILT[k](pt)).length;
    const nPick = ptPick.size, allOn = list.length && list.every((pt) => ptPick.has(pt.id));
    const pills = [["", "ทั้งหมด"], ["pot", "มีกระถาง"], ["nopot", "ไม่มีกระถาง"], ["used", "มีต้นปลูกอยู่"], ["free", "ว่าง"], ["paused", "⏸ ปิดอยู่"], ["bad", "⚠ มีปัญหา"]];
    const top = `<div class="fp-hero"><div><h2 class="fp-ttl">🪴 จุดปลูก (${all.length})</h2><div class="muted">กระถางที่วางจากเมนู 📋 แม่แบบกระถาง จะขึ้นในรายการนี้ · ตั้งช่องปลูก/ลากพืชทำที่เมนูแม่แบบ</div></div></div>
      <div class="row toprow fp-ttop"><input id="fp-ptq" class="fp-search" placeholder="🔍 ค้นชื่อจุดปลูกหรือพื้นที่" value="${esc(ptQ)}" autocomplete="off">
        ${pills.map(([k, t]) => `<button class="pill ${ptF === k ? "on" : ""}" data-fp-ptf="${k || "all"}">${t} (${cnt(k)})</button>`).join("")}
        <select data-fp-ptarea="1" data-search="1"><option value="*" ${ptArea === "*" ? "selected" : ""}>📍 ทุกพื้นที่</option>${areas.map((a) => `<option value="${esc(a)}" ${ptArea === a ? "selected" : ""}>📍 ${esc(a)}</option>`).join("")}<option value="" ${ptArea === "" ? "selected" : ""}>(ยังไม่ตั้งพื้นที่)</option></select>
        <span style="flex:1"></span><span class="muted">เรียง</span><select data-fp-ptsort="1">${[["near", "📏 ใกล้ตัวก่อน"], ["name", "ชื่อ ก–ฮ"], ["used", "🌱 ต้นมากสุด"], ["bad", "⚠ มีปัญหาก่อน"]].map(([k, t]) => `<option value="${k}" ${ptSort === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>`;
    const bulk = nPick ? `<div class="fp-bulk"><b>✔ เลือก ${nPick} จุด</b><span class="muted">ทำกับที่เลือก:</span>
        <button class="btn alt mini" data-fp-ptbulk="pause">⏸ ปิดชั่วคราว</button><button class="btn alt mini" data-fp-ptbulk="resume">▶ เปิดจุด</button>
        <label>📍 พื้นที่ <input id="fp-ptarea-in" placeholder="ชื่อพื้นที่" maxlength="30" style="width:140px"></label><button class="btn alt mini" data-fp-ptbulk="area">ตั้ง</button>
        <label>🔁 แม่แบบ <select id="fp-pttpl" data-search="1">${tpls.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select></label><button class="btn alt mini" data-fp-ptbulk="tpl" ${tpls.length ? "" : "disabled"}>ใช้</button>
        <button class="btn bad mini" data-fp-ptbulk="del">🗑️ ลบ ${nPick} จุด</button><button class="btn alt mini" data-fp-ptbulk="clear">ยกเลิกที่เลือก</button></div>`
      : `<div class="muted fp-hint">💡 ติ๊กช่อง ▢ หน้าจุดปลูกเพื่อเลือกหลายจุด แล้วจะมีปุ่ม ปิด/เปิด, ตั้งพื้นที่, ใช้แม่แบบ และลบพร้อมกันขึ้นตรงนี้</div>`;
    const row = (pt) => {
      const tp = pt.tpl ? tpls.find((x) => x.id === pt.tpl) : null, d = distM(pt), tot = nSlots(pt), free = Math.max(0, tot - pt.used);
      const freeTip = SIZES.slice().reverse().map((z) => `${SIZE_TH[z]} ${(pt.slots[z] || []).length} ช่อง`).join(" · ");
      return `<div class="fp-prow3 ${pt.id === ptSel ? "on" : ""} ${pt.base ? "" : "bad"} ${pt.paused ? "paused" : ""}">
        <span class="fp-ck" data-fp-ptick="${esc(pt.id)}">${ptPick.has(pt.id) ? "✓" : ""}</span>
        <div class="nm"><div class="row"><input data-fp-ptname="${esc(pt.id)}" value="${esc(pt.name)}" maxlength="30">
            ${pt.base ? "" : `<span class="fp-chip bad">⚠ ไม่พบพร็อพ</span><button class="btn gold mini" data-fp-ptfix="${esc(pt.id)}" title="วางกระถางของฟาร์มแทนที่ตำแหน่งเดิม ต้นที่ปลูกอยู่ยังอยู่">🔧 ซ่อม</button>`}
            ${pt.paused ? `<span class="fp-chip">⏸ ปิดอยู่ · ปลูกใหม่ไม่ได้</span>` : ""}</div>
          <small>${d !== null ? `📏 ห่าง ${d} ม. · ` : ""}${tp ? `📋 ${esc(tp.name)}` : pt.propId ? "🧱 พร็อพ" : pt.ground ? "🟫 พื้นดิน" : "กระถางเดิม"} · <span title="${esc(freeTip)}">▦ ว่าง ${free}/${tot} ช่อง</span>
            ${pt.used ? ` · <button class="fp-link" data-fp-ptplants="${esc(pt.id)}">🌱 ปลูกอยู่ ${pt.used} ต้น ›</button>` : ""}</small>
          <div class="row"><input class="fp-area" data-fp-ptareaone="${esc(pt.id)}" value="${esc(pt.area || "")}" placeholder="📍 ตั้งชื่อพื้นที่" maxlength="30"><small class="muted">🗺️ แผนที่เกม: ${esc((pt.base && pt.base.areaId) || pt.areaId || "-")}</small></div></div>
        ${pt.base ? `<button class="btn blue" data-fp-goto="${pt.base.x}|${pt.base.y}|${pt.base.z}">🌀 วาร์ป</button>` : `<button class="btn blue" disabled>🌀 วาร์ป</button>`}
        ${pt.base && tp ? `<button class="btn alt" data-fp-ptcan="${esc(pt.id)}" title="ตั้งบัวรดน้ำที่กระถางนี้เลย (ย่อหน้าต่าง) · บันทึกเป็นบัวของแม่แบบ ${esc(tp.name)} · ยืนใกล้กระถางก่อน">🫖 ปรับบัวที่นี่</button>` : ""}
        <button class="btn gold" data-fp-ptedit="${esc(pt.id)}">✏️ แก้ไข</button>
        <span class="fp-more"><button class="btn alt" data-fp-ptmenu="${esc(pt.id)}">⋯</button>${ptMenu === pt.id ? `<div class="fp-menu">
          <button class="btn alt" data-fp-ptpause="${esc(pt.id)}">${pt.paused ? "▶ เปิดจุดนี้" : "⏸ ปิดชั่วคราว"}</button>
          <button class="btn alt" data-fp-movehere="${esc(pt.id)}" data-confirm="ย้าย ${esc(pt.name)} มาตรงที่คุณยืนอยู่?${pt.used ? " (ต้นที่ปลูกอยู่ย้ายตาม)" : ""}">📦 ย้ายมาที่นี่</button>
          <button class="btn bad" data-fp-a="pointDelete" data-id="${esc(pt.id)}" data-confirm="ลบจุดปลูก ${esc(pt.name)}? ต้นที่ปลูกอยู่ในจุดนี้จะหายไปด้วย (พร็อพยังอยู่)">🗑️ ลบจุดนี้</button></div>` : ""}</span></div>`;
    };
    return `${fixId ? fixWindow() : ""}${top}${bulk}<div class="box fp-plist3"><div class="fp-prow3 head"><span class="fp-ck" data-fp-ptickall="1">${allOn ? "✓" : ""}</span><span class="muted">ติ๊กทั้งหมดที่เห็น (${list.length})</span></div>
      ${list.map(row).join("") || `<div class="muted" style="padding:10px">${all.length ? "ไม่พบจุดปลูกที่ตรงกับตัวกรอง" : "ยังไม่มีจุดปลูก · ไปที่ 📋 แม่แบบกระถาง แล้วกด 📍 วาง"}</div>`}</div>`;
  }
  // v2.3.0 📋 แม่แบบกระถาง (เมนูแรก): รายการ + รายละเอียด · 👁 ดู / 📍 วาง / ✏️ แก้ในเกม / ลบ
  let tplRain = null;   // v3.13.1 🌧️ แบบรดน้ำของแม่แบบ (ร่างที่ยังไม่บันทึก) { id, style, rain }
  let tplSel = "", newTpl = null, newQ = "", tplQ = "", tplF = "", applyPick = null;
  // v2.4.0 📋 แม่แบบกระถาง ตามหน้าจำลอง: ค้นหา + ตัวกรอง · รายการการ์ด · รายละเอียดเป็นชิป · ทำสำเนา · ใช้กับจุดปลูกอื่น
  // v3.13.1 🌧️ แบบรดน้ำของแม่แบบ: บัว / ฝนของเกม (แม่แบบที่ไม่เคยตั้ง = ใช้ค่ารวม)
  function tplRainCan(t) { const f = F(), base = (t && t.can) || (f.settings && f.settings.can) || {}; return base; }
  function tplRainBox(t) {
    const base = tplRainCan(t);
    if (!tplRain || tplRain.id !== t.id) tplRain = { id: t.id, style: base.style === "rain" ? "rain" : "can", rain: { ...(base.rain || {}) }, dirty: false };
    const rn = { size: "Small_Plant", f: 0, r: 0, u: 0, sec: 4, plant: "Mandrake", clip: "", clipSec: 3, ...tplRain.rain }, rainy = tplRain.style === "rain";
    const SZ = [["Small_Plant", "เล็ก"], ["Medium_Plant", "กลาง"], ["Large_Plant", "ใหญ่"]];
    const numIn = (k, v, lo, hi, step, unit) => `<span class="olab"><input type="number" min="${lo}" max="${hi}" step="${step}" class="oin" data-fp-trn="${k}" value="${esc(v)}"> ${unit}</span>`;
    return `<div class="ob fp-tplrain"><h3>🌧️ แบบรดน้ำของแม่แบบนี้ <small>· 🧪 ทดลอง · ${t.can ? "ตั้งเฉพาะแม่แบบ" : "ตอนนี้ใช้ค่ารวม"}</small></h3>
      <div class="fp-trgrid"><div class="mkv"><span class="k">ใช้แบบ</span><span class="olab"><button class="pill ${!rainy ? "on" : ""}" data-fp-trst="style:can">🪣 บัวรดน้ำ</button><button class="pill ${rainy ? "on" : ""}" data-fp-trst="style:rain">🌧️ ฝนของเกม</button></span></div></div>
      ${rainy ? `<div class="fp-trgrid">
        <div class="mkv"><span class="k">ขนาดกระถางเกม</span><span class="olab">${SZ.map(([k, x]) => `<button class="pill ${rn.size === k ? "on" : ""}" data-fp-trst="size:${k}">${x}</button>`).join("")}</span></div>
        <div class="mkv"><span class="k">ขยับ หน้า-หลัง</span>${numIn("f", rn.f, -500, 500, 5, "ซม. บวก = ทางคนปลูก")}</div>
        <div class="mkv"><span class="k">ขยับ ซ้าย-ขวา</span>${numIn("r", rn.r, -500, 500, 5, "ซม. บวก = ขวา")}</div>
        <div class="mkv"><span class="k">ขยับ สูง-ต่ำ</span>${numIn("u", rn.u, -500, 500, 5, "ซม. ลบ = จมลง")}</div>
        <div class="mkv"><span class="k">ฝนขึ้นนาน</span>${numIn("sec", rn.sec, 1, 20, 0.5, "วินาที")}</div>
        <div class="mkv"><span class="k">พืชที่ใช้ปลุกฝน</span><span class="olab"><input class="oin" data-fp-trn="plant" value="${esc(rn.plant)}" placeholder="Mandrake"></span></div>
        <div class="mkv"><span class="k">ท่าตัวละคร (แบบฝน)</span><input class="oin" style="width:100%;text-align:left" data-fp-trn="clip" value="${esc(rn.clip)}" placeholder="เว้นว่าง = ไม่ใช้ท่า"></div>
        <div class="mkv"><span class="k">ท่านาน</span>${numIn("clipSec", rn.clipSec, 0.5, 15, 0.5, "วินาที")}</div></div>` : `<div class="omut">ใช้บัวรดน้ำ · ตั้งตำแหน่งบัวด้วยปุ่ม 🫖 ด้านล่าง</div>`}
      <div class="orow">${rainy ? `<button class="btn gold" data-fp-tplrain="${esc(t.id)}">🌧️ ปรับฝนในเกม (ย่อจอ)</button><button class="btn blue" data-fp-trtry="${esc(t.id)}">▶ ลองฝนที่กระถางใกล้ฉัน</button>` : ""}<button class="btn gold" data-fp-trsave="${esc(t.id)}">💾 บันทึกแบบรดน้ำของแม่แบบ</button>${tplRain.dirty ? `<span class="omut" style="margin:0">ยังไม่ได้บันทึก</span>` : ""}</div></div>`;
  }
  function templatesPage() {
    const f = F(), all = f.templates || [];
    const uses = (t) => f.points.filter((x) => !x.temp && x.tpl === t.id).length;
    const q = tplQ.toLowerCase();
    const fit = (t) => (!q || `${t.name} ${shortName(t.model || "")}`.toLowerCase().includes(q))
      && (!tplF || (tplF === "pot" && t.model) || (tplF === "nopot" && !t.model) || (tplF === "unused" && !uses(t)));
    const list = all.filter(fit);
    if (tplSel && !all.some((x) => x.id === tplSel)) tplSel = "";
    if (!tplSel && list[0]) tplSel = list[0].id;
    const cnt = (k) => all.filter((t) => !k || (k === "pot" && t.model) || (k === "nopot" && !t.model) || (k === "unused" && !uses(t))).length;
    const sz = (t) => SIZES.slice().reverse().map((z) => `${SIZE_TH[z].replace("ต้น", "")} ${(t.slots[z] || []).length}`).join(" · ");
    const top = `<div class="fp-hero"><div><h2 class="fp-ttl">📋 แม่แบบกระถาง</h2><div class="muted">แม่แบบ = โมเดลกระถาง + ช่องปลูก + ค่าที่ลากพืชไว้ · วางกระถางจากแม่แบบแล้วปลูกได้ทันที</div></div></div>
      <div class="row toprow fp-ttop"><input id="fp-tplq" class="fp-search" placeholder="🔍 ค้นชื่อแม่แบบหรือโมเดล" value="${esc(tplQ)}" autocomplete="off">
        ${[["", "ทั้งหมด"], ["pot", "มีกระถาง"], ["nopot", "ไม่มีกระถาง"], ["unused", "ยังไม่ได้ใช้งาน"]].map(([k, t]) => `<button class="pill ${tplF === k ? "on" : ""}" data-fp-tplf="${k || "all"}">${t} (${cnt(k)})</button>`).join("")}
        <span style="flex:1"></span><span class="muted">สร้างแม่แบบ:</span>
        <button class="btn gold mini" data-fp-tplnew="pot" title="เลือกแบบมีกระถางหรือไม่มีกระถางในหน้าต่างถัดไป">➕ เพิ่มแม่แบบ</button>
        ${f.propsOn ? setupBtn(1, "➕ จากวัตถุที่อยู่ตรงหน้า", "gold mini") : ""}</div>`;
    const left = `<div class="box fp-plist2"><h3>แม่แบบ (${list.length}${list.length !== all.length ? `/${all.length}` : ""})</h3>
      ${list.map((t) => `<button type="button" class="fp-prow fp-mrow ${t.id === tplSel ? "on" : ""}" data-fp-tsel="${esc(t.id)}"><div>${esc(t.name)}<small>${t.model ? esc(shortName(t.model)) : "🟢 ไม่มีกระถาง (วางแค่ช่องปลูก)"} · ${sz(t)} · ใช้อยู่ ${uses(t)} จุด</small></div></button>`).join("")
        || `<div class="muted">${all.length ? "ไม่พบแม่แบบที่ตรงกับตัวกรอง" : "ยังไม่มีแม่แบบ · กด ➕ ด้านบนเพื่อสร้าง"}</div>`}</div>`;
    const t = all.find((x) => x.id === tplSel);
    let right = `<div class="box fp-empty"><span class="muted">เลือกแม่แบบทางซ้าย · หรือกด ➕ ด้านบนเพื่อสร้างแม่แบบใหม่</span></div>`;
    if (t) {
      const types = f.types.filter((x) => x.enabled && (t.slots[x.size] || []).length);
      const adjN = types.filter((x) => (t.adj || {})[x.id]).length;
      right = `<div class="box fp-detail">
        <input data-fp-tplname="${esc(t.id)}" value="${esc(t.name)}" maxlength="40" class="fp-name">
        <div class="fp-chips"><span class="fp-chip">${t.model ? "🪴 มีกระถาง" : "🟢 ไม่มีกระถาง"}</span>${t.can ? `<span class="fp-chip">🫖 บัวเฉพาะ</span>` : ""}${t.model ? `<span class="fp-chip" title="${esc(t.model)}">${esc(shortName(t.model))}</span>` : ""}<span class="fp-chip">📍 ใช้อยู่ ${uses(t)} จุด</span></div>
        <div class="fp-ov">${topView(t)}
          <div class="col" style="flex:1;gap:10px;min-width:260px">
            <div><div class="muted">ช่องปลูก</div><div class="fp-zcount">${SIZES.slice().reverse().map((z) => `<span><i class="fp-dotk z${z}"></i>${SIZE_TH[z].replace("ต้น", "")} <b>${(t.slots[z] || []).length}</b></span>`).join("")}</div></div>
            <div><div class="muted">พืชที่ปรับตำแหน่งไว้ ${adjN}/${types.length} ชนิด (✏️ = ปรับแล้ว)</div>
              <div class="fp-chips">${types.map((x) => `<span class="fp-chip ${(t.adj || {})[x.id] ? "gold" : ""}">${esc(x.name)}${(t.adj || {})[x.id] ? " ✏️" : ""}</span>`).join("") || `<span class="muted">ยังไม่มีพืชที่ปลูกในแม่แบบนี้ได้</span>`}</div></div>
            <div class="fp-steps">
              <button class="btn blue" data-fp-tplpv="${esc(t.id)}">👁 ดูแม่แบบตรงหน้า</button>
              <button class="btn gold" data-fp-tplplace="${esc(t.id)}">📍 ${t.model ? "วางกระถางจากแม่แบบนี้" : "วางช่องปลูกจากแม่แบบนี้"}</button>
              <button class="btn gold" data-fp-tplmulti="${esc(t.id)}" title="วางต่อกันหลายจุดโดยไม่ต้องเปิดเมนู · Z/C เปลี่ยนแม่แบบในเกม">🔁 วางหลายจุด</button>
            </div>
            <div class="fp-note">กดแล้วเมนูจะปิดชั่วคราว (กด Home = เสร็จ กลับหน้านี้) · วาง: มองที่พื้น · Q/E หมุน · G วาง · Backspace ยกเลิก · กระถางที่วางจะขึ้นใน 🪴 จุดปลูก</div>
          </div></div>
        ${tplRainBox(t)}
        <div class="row fp-foot"><button class="btn alt" data-fp-tpledit="${esc(t.id)}">✏️ แก้ไขในหน้าจอ</button>
          <button class="btn alt" data-fp-tplcopy="${esc(t.id)}">📄 ทำสำเนาแม่แบบ</button>
          <button class="btn blue" data-fp-tplto="${esc(t.id)}">🔁 ใช้กับจุดปลูกอื่น</button>
          <button class="btn alt" data-fp-tplrain="${esc(t.id)}" title="ลากลูกศรตั้งจุดที่ฝนตกในเกม (ย่อหน้าต่าง) · ยืนใกล้กระถางที่ใช้แม่แบบนี้">🌧️ ปรับฝนเฉพาะแม่แบบนี้</button>
          <button class="btn alt" data-fp-tplcan="${esc(t.id)}" title="ตั้งบัวรดน้ำเฉพาะแม่แบบนี้ (ย่อหน้าต่าง)">🫖 ปรับบัวเฉพาะแม่แบบนี้</button>${t.can ? `<button class="btn alt mini" data-fp-tplcanreset="${esc(t.id)}" title="กลับไปใช้บัวค่ารวม">↺</button>` : ""}
          <span style="flex:1"></span><button class="btn bad" data-fp-tpldel="${esc(t.id)}">🗑️ ลบแม่แบบ</button></div></div>`;
    }
    return `${top}<div class="split" style="grid-template-columns:320px 1fr">${left}${right}</div>${newTpl ? newTplWindow() : ""}${applyPick ? tplApplyWindow() : ""}`;
  }
  // 🔁 ใช้แม่แบบกับจุดปลูกอื่น: ติ๊กหลายจุด (จุดที่มีต้นปลูกอยู่ในช่องที่แม่แบบลบออก จะถูกข้าม)
  // v2.6.9 🔧 ซ่อมจุดที่ไม่พบพร็อพ 3 ทาง
  function fixWindow() {
    const f = F(), pt = f.points.find((x) => x.id === fixId);
    if (!pt) { fixId = ""; return ""; }
    const used = pt.used || f.plants.filter((x) => x.pot === pt.id).length;
    const opt = (k, t, sub) => `<button class="fp-fixopt" data-fp-fixgo="${k}"><b>${t}</b><div class="muted">${sub}</div></button>`;
    return `<div class="fp-modal"><div class="fp-win" style="width:min(560px,94%)">
      <header><h2>🔧 ซ่อมจุดปลูก: ${esc(pt.name)}</h2><button class="x" data-fp-fixclose="1">&times;</button></header>
      <div class="col" style="padding:14px;gap:10px"><div class="muted">หาพร็อพของจุดนี้ไม่เจอ (อาจถูกลบหรือย้าย) · ต้นที่ปลูกอยู่ ${used} ต้น จะไม่หายไม่ว่าเลือกแบบไหน</div>
        ${opt("aim", "🎯 ผูกกับพร็อพที่ใกล้ตัวที่สุด", "ไปยืนข้างพร็อพ (จาก Portkey_Props) ที่ต้องการก่อน แล้วกด · หาในระยะ 5 เมตร")}
        ${opt("own", "🪴 วางกระถางของฟาร์มแทน", "ใช้โมเดลของแม่แบบ วางที่ตำแหน่งเดิม ไม่ต้องมีพร็อพ")}
        ${opt("ground", "▦ เปลี่ยนเป็นแบบไม่มีกระถาง", "ใช้ช่องปลูกเดิมบนพื้นที่ตำแหน่งเดิม")}
        <div class="row"><span style="flex:1"></span><button class="btn alt" data-fp-fixclose="1">ยกเลิก</button></div></div></div></div>`;
  }
  function tplApplyWindow() {
    const f = F(), tp = (f.templates || []).find((x) => x.id === applyPick.tplId);
    if (!tp) { applyPick = null; return ""; }
    const q = applyPick.q.toLowerCase();
    const list = f.points.filter((x) => !x.temp && x.tpl !== tp.id && (!q || `${x.name} ${x.area || ""}`.toLowerCase().includes(q)));
    return `<div class="fp-modal"><div class="fp-win" style="width:min(640px,94%)">
      <header><h2>🔁 ใช้ "${esc(tp.name)}" กับจุดปลูกอื่น</h2><button class="x" data-fp-applyclose="1">&times;</button></header>
      <div class="fp-body"><input id="fp-applyq" class="fp-search" style="max-width:none" placeholder="🔍 ค้นชื่อจุดปลูกหรือพื้นที่" value="${esc(applyPick.q)}" autocomplete="off">
        <div class="muted">ช่องปลูกและค่าที่ลากพืชไว้ของจุดที่ติ๊กจะเปลี่ยนตามแม่แบบนี้ · ต้นที่ปลูกอยู่ย้ายไปช่องใหม่ขนาดเดียวกัน ถ้าช่องไม่พอจะข้ามจุดนั้น</div>
        <div class="fp-plist">${list.map((pt) => `<div class="fp-prow" data-fp-applytick="${esc(pt.id)}"><span class="fp-ck">${applyPick.ids.has(pt.id) ? "✓" : ""}</span><div style="flex:1">${esc(pt.name)}<small>${pt.tpl ? `📋 ${esc(((f.templates || []).find((x) => x.id === pt.tpl) || {}).name || "-")}` : "ไม่มีแม่แบบ"}${pt.area ? ` · 📍 ${esc(pt.area)}` : ""}${pt.used ? ` · 🌱 ปลูกอยู่ ${pt.used} ต้น` : ""}</small></div></div>`).join("") || `<div class="muted">ไม่มีจุดปลูกอื่น</div>`}</div></div>
      <footer><span class="muted" style="flex:1">เลือก ${applyPick.ids.size} จุด</span><button class="btn alt" data-fp-applyclose="1">ยกเลิก</button><button class="btn gold" data-fp-applygo="1" ${applyPick.ids.size ? "" : "disabled"}>🔁 ใช้กับ ${applyPick.ids.size} จุด</button></footer>
    </div></div>`;
  }
  function newTplWindow() {
    const q = newQ.toLowerCase(), all = F().potModels || [];
    const list = all.filter((m) => !q || m.toLowerCase().includes(q)).slice(0, 200);
    return `<div class="fp-modal"><div class="fp-win" style="width:min(680px,94%)">
      <header><h2>➕ สร้างแม่แบบใหม่</h2><button class="x" data-fp-tplnewclose="1">&times;</button></header>
      <div class="fp-body">
        <label>ชื่อแม่แบบ</label><input id="fp-newtplname" value="${esc(newTpl.name || "")}" maxlength="40" placeholder="เช่น โต๊ะกระถางกลาง">
        <label>แบบแม่แบบ</label>
        <div class="row"><button class="btn ${newTpl.noProp ? "alt" : "gold"}" data-fp-noprop="0" ${F().propsOn ? "" : "disabled"}>🪴 มีกระถาง (พร็อพ)</button><button class="btn ${newTpl.noProp ? "gold" : "alt"}" data-fp-noprop="1">🟢 ไม่มีกระถาง (วางแค่ช่องปลูก)</button></div>
        ${newTpl.noProp ? `<div class="muted">วางแค่ช่องปลูกตรงจุดที่มอง เหมาะกับโต๊ะหรือแปลงดินที่มีอยู่ในแผนที่แล้ว หรือพื้นดินเปล่า · ตอนวางจะเห็นต้นตัวอย่างลอยตามช่อง</div>` : `
        <label>โมเดลกระถาง (เลือกจากรายการ หรือวาง path เอง)</label>
        <div class="row"><input id="fp-newtplq" placeholder="🔍 ค้นหา เช่น Planting, Sanc, Planter" value="${esc(newQ)}" style="flex:1" autocomplete="off"></div>
        <div class="fp-plist" style="max-height:300px">${list.map((m) => `<button type="button" class="fp-prow fp-mrow ${newTpl.model === m ? "on" : ""}" data-fp-newmodel="${esc(m)}"><div>${esc(shortName(m))}<small>${esc(m.split("/").slice(2, -1).join("/"))}</small></div></button>`).join("") || `<div class="muted">ไม่เจอ · วาง path เองด้านล่าง</div>`}</div>
        <input id="fp-newtplpath" placeholder="/Game/…/SM_ชื่อ.SM_ชื่อ" value="${esc(newTpl.model || "")}" spellcheck="false" autocomplete="off">`}
        <div class="muted">กดวางแล้ว: มองที่พื้น Q/E หมุน G วาง › ตั้งช่องปลูก › ลากพืช › Enter บันทึกเป็นแม่แบบ</div>
      </div>
      <footer><span style="flex:1"></span><button class="btn alt" data-fp-tplnewclose="1">ยกเลิก</button><button class="btn gold" data-fp-tplnewgo="1">📍 วางในเกม</button></footer>
    </div></div>`;
  }
  // 📋 แม่แบบกระถาง
  function tplWindow() {
    const list = F().templates || [];
    const pt = F().points.find((x) => x.id === ptSel);
    const sz = (t) => SIZES.slice().reverse().map((z) => `${SIZE_TH[z]} ${(t.slots[z] || []).length}`).join(" · ");
    return `<div class="fp-modal"><div class="fp-win" style="width:min(720px,94%)">
      <header><h2>📋 แม่แบบกระถาง</h2><button class="x" data-fp-tplclose="1">&times;</button></header>
      <div class="fp-body">
        <div class="muted">วางที่นี่ = วางกระถางใหม่ตรงหน้า พร้อมช่องปลูกและค่าปรับของทุกพืช แล้วลากย้ายได้เลย (ย่อหน้าต่าง)</div>
        ${list.map((t) => `<div class="fp-tplrow"><div style="flex:1"><input data-fp-tplname="${esc(t.id)}" value="${esc(t.name)}" maxlength="40"><small>${esc(shortName(t.model) || "ไม่มีโมเดล")} · ${sz(t)} · ปรับพืชไว้ ${Object.keys(t.adj || {}).length} ชนิด</small></div>
          <button class="btn gold mini" data-fp-tplplace="${esc(t.id)}" ${t.model ? "" : "disabled"}>📍 วางที่นี่</button>
          <button class="btn blue mini" data-fp-tpledit="${esc(t.id)}" ${t.model ? "" : "disabled"} title="วางกระถางชั่วคราวตรงหน้า แก้ช่องปลูก/ลากพืช แล้วบันทึกกลับเข้าแม่แบบ">✏️ แก้ในเกม</button>
          ${pt ? `<button class="btn alt mini" data-fp-tplapply="${esc(t.id)}" title="ใช้ช่องและค่าปรับกับ ${esc(pt.name)}">ใช้กับ ${esc(pt.name)}</button>` : ""}
          <button class="btn bad mini" data-fp-tpldel="${esc(t.id)}">ลบ</button></div>`).join("") || `<div class="muted">ยังไม่มีแม่แบบ · ตั้งค่ากระถางให้เสร็จ แล้วกด 📋 บันทึกเป็นแม่แบบ</div>`}
      </div>
      <footer><span class="muted" style="flex:1">แก้ชื่อในช่องแล้วกดออกจากช่องเพื่อบันทึกชื่อ</span><button class="btn alt" data-fp-tplclose="1">ปิด</button></footer>
    </div></div>`;
  }

  function propWindow() {
    const f = F(), q = propQ.toLowerCase();
    const used = new Set(f.points.map((x) => x.propId));
    const at = f.points[0] && f.points[0].base;
    const list = f.props.filter((p) => (propPick.all || p.pot) && (!q || `${p.name} ${p.model}`.toLowerCase().includes(q)));
    return `<div class="fp-modal"><div class="fp-win" style="width:min(640px,94%)">
      <header><h2>เลือกจากรายการพร็อพ</h2><button class="x" data-fp-close="props">&times;</button></header>
      <div class="fp-body"><div class="row"><input id="fp-propq" placeholder="🔍 ค้นหาพร็อพ" value="${esc(propQ)}" style="flex:1" autocomplete="off">
        <label class="perm"><input type="checkbox" data-fp-propall="1" ${propPick.all ? "checked" : ""}> แสดงพร็อพทั้งหมด (ไม่ใช่แค่กระถาง)</label></div>
        <div class="muted">ติ๊กได้หลายอัน · อันที่เป็นจุดปลูกแล้วจะเป็นสีจาง</div>
        <div class="fp-plist">${list.map((p) => { const u = used.has(p.id); return `<label class="fp-prow ${u ? "off" : ""}"><input type="checkbox" data-fp-prop="${esc(p.id)}" ${u ? "disabled checked" : propPick.ids.has(p.id) ? "checked" : ""}><div style="flex:1">${esc(p.name)}<small>${esc(shortName(p.model))}${u ? " · เป็นจุดปลูกแล้ว" : ""}</small></div>${u ? "" : `<button class="btn alt mini" data-fp-goto="${p.x}|${p.y}|${p.z}">วาร์ป</button>`}</label>`; }).join("") || `<div class="muted">ไม่พบพร็อพ${propPick.all ? "" : "กระถาง"} (วางด้วยแท็บ 🧱 พร็อพ ก่อน)</div>`}</div></div>
      <footer><span style="flex:1"></span><button class="btn alt" data-fp-close="props">ยกเลิก</button><button class="btn gold" data-fp-propmake="1" ${propPick.ids.size ? "" : "disabled"}>สร้างจุดปลูก ${propPick.ids.size} จุด</button></footer>
    </div></div>`;
  }


  // =====================================================================
  // 🌱 ต้นที่ปลูกอยู่
  // =====================================================================
  function statusOf(p, now) {
    if (p.ripe) return ["ripe", "🌸 รอเก็บ"];
    const grown = p.done + (p.from != null ? Math.min(p.cur, Math.max(0, now - p.from)) : 0);
    return ["grow", `🌱 ขั้น ${p.stage}/${p.stages} · ${p.total ? Math.floor((grown / p.total) * 100) : 0}% · เต็มใน ${fmtMs(p.total - grown)}`];
  }
  // v2.4.0 🌱 ต้นที่ปลูกอยู่ ตามหน้าจำลอง: ตัวเลขสรุป (กดกรอง เลือกได้หลายอัน) · ⏰ ใกล้หาย · กรองคน/จุด/พื้นที่ · ติ๊กลบหลายต้น เลือกคืนเมล็ดได้
  let plF = new Set(), plOwner = "", plPt = "", plArea = "*", plSort = "gone", plPick = new Set();
  const NEAR_MS = 15 * 60000;
  function plantsPage() {
    const f = F(), now = f.now, q = plantQ.toLowerCase();
    const rows = f.plants.map((p) => { const s = statusOf(p, now), left = p.goneAt ? p.goneAt - now : null; return { p, s, left, near: left !== null && left <= NEAR_MS }; });
    const kOf = (r) => ({ grow: r.s[0] === "grow", ripe: r.s[0] === "ripe", near: r.near });
    const areas = [...new Set(f.plants.map((p) => p.area || "").filter(Boolean))].sort();
    const base = rows.filter(({ p }) => (!q || `${p.name} ${p.owner} ${p.sub || ""}`.toLowerCase().includes(q)) && (!plOwner || p.owner === plOwner) && (!plPt || p.pointId === plPt) && (plArea === "*" || (p.area || "") === plArea));
    const list = base.filter((r) => !plF.size || [...plF].some((k) => kOf(r)[k]));
    const SORTS = { gone: (a, b) => (a.left ?? 9e15) - (b.left ?? 9e15), name: (a, b) => a.p.name.localeCompare(b.p.name, "th"), owner: (a, b) => a.p.owner.localeCompare(b.p.owner, "th"), new: (a, b) => (b.p.plantedAt || 0) - (a.p.plantedAt || 0) };
    list.sort(SORTS[plSort] || SORTS.gone);
    for (const id of [...plPick]) if (!f.plants.some((x) => x.id === id)) plPick.delete(id);
    const max = f.settings.maxTotal, n = (k) => base.filter((r) => kOf(r)[k]).length;
    const card = (k, t, cls) => `<button class="fp-stat ${cls || ""} ${plF.has(k) ? "on" : ""}" data-fp-plf="${k}"><small>${t}</small><b>${n(k)}</b></button>`;
    const ptName = plPt ? (f.points.find((x) => x.id === plPt) || {}).name || "-" : "";
    const top = `<div class="fp-hero"><div><h2 class="fp-ttl">🌱 ต้นที่ปลูกอยู่</h2><div class="muted">ทั้งเซิร์ฟ ${f.plants.length} / ${max > 0 ? `${max} ต้น` : "ไม่จำกัด"} · ต้นที่โตเต็มแล้วไม่มีใครเก็บ จะหายไปตามเวลาที่ตั้ง</div></div></div>
      <div class="fp-stats"><button class="fp-stat ${plF.size ? "" : "on"}" data-fp-plf="all"><small>ทั้งหมด</small><b>${base.length}</b></button>${card("grow", "🌱 กำลังโต")}${card("ripe", "🌸 รอเก็บ")}${card("near", "⏰ ใกล้หาย (≤15 นาที)", "warn")}</div>
      <div class="row toprow fp-ttop"><input id="fp-plq2" class="fp-search" placeholder="🔍 ค้นชื่อพืชหรือคนปลูก" value="${esc(plantQ)}" autocomplete="off">
        <select data-fp-plarea="1" data-search="1"><option value="*" ${plArea === "*" ? "selected" : ""}>📍 ทุกพื้นที่</option>${areas.map((a) => `<option value="${esc(a)}" ${plArea === a ? "selected" : ""}>📍 ${esc(a)}</option>`).join("")}<option value="" ${plArea === "" ? "selected" : ""}>(ยังไม่ตั้งพื้นที่)</option></select>
        ${plOwner ? `<span class="fp-chip gold">👤 ${esc(plOwner)} <button class="fp-x" data-fp-plowner="">✕</button></span>` : ""}
        ${plPt ? `<span class="fp-chip gold">🪴 ${esc(ptName)} <button class="fp-x" data-fp-plpt="">✕</button></span>` : ""}
        <span style="flex:1"></span><span class="muted">เรียง</span><select data-fp-plsort="1">${[["gone", "⏰ ใกล้หายก่อน"], ["name", "ชื่อพืช"], ["owner", "คนปลูก"], ["new", "ปลูกล่าสุด"]].map(([k, t]) => `<option value="${k}" ${plSort === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>`;
    const canDel = P("farmRemove"), nPick = plPick.size, allOn = list.length && list.every((r) => plPick.has(r.p.id));
    const bulk = !canDel ? "" : nPick ? `<div class="fp-bulk"><b>✔ เลือก ${nPick} ต้น</b>
        <button class="btn bad mini" data-fp-pldel="refund">🗑️ ลบ ${nPick} ต้น · คืนเมล็ด</button><button class="btn bad mini" data-fp-pldel="norefund">🗑️ ลบ ${nPick} ต้น · ไม่คืนเมล็ด</button>
        <button class="btn alt mini" data-fp-pldel="clear">ยกเลิกที่เลือก</button></div>`
      : `<div class="muted fp-hint">💡 ติ๊กช่อง ▢ หน้าต้นไม้เพื่อเลือกหลายต้น แล้วจะมีปุ่มลบพร้อมกันขึ้นตรงนี้ (เลือกได้ว่าจะคืนเมล็ดไหม)</div>`;
    return `${top}${bulk}<div class="box"><table class="fp-pltab"><tr>${canDel ? `<th><span class="fp-ck" data-fp-pltickall="1">${allOn ? "✓" : ""}</span></th>` : ""}<th>พืช</th><th>คนปลูก</th><th>จุดปลูก</th><th>ปุ๋ย</th><th>สถานะ</th><th>หายไปใน</th><th></th></tr>
      ${list.map(({ p, s, left, near }) => `<tr class="${near ? "near" : ""}">${canDel ? `<td><span class="fp-ck" data-fp-pltick="${esc(p.id)}">${plPick.has(p.id) ? "✓" : ""}</span></td>` : ""}
        <td>${esc(p.name)}</td><td><button class="fp-chip fp-link" data-fp-plowner="${esc(p.owner)}" title="ดูเฉพาะต้นของคนนี้">👤 ${esc(p.owner)}</button>${p.sub ? `<small style="display:block;font-size:12px;opacity:.72">${esc(p.sub)}</small>` : ""}</td>
        <td class="muted">${p.pointId ? `<button class="fp-link" data-fp-plpt="${esc(p.pointId)}">${esc(p.point || "-")}</button>` : esc(p.point || "-")}${p.area ? `<br><small>📍 ${esc(p.area)}</small>` : ""}</td>
        <td class="muted">${esc(p.fert || "-")}</td><td>${esc(s[1])}</td><td class="${near ? "warn" : "muted"}">${left !== null ? `${near ? "⏰ " : ""}${fmtMs(left)}` : "-"}</td>
        <td><div class="row" style="flex-wrap:nowrap"><button class="btn blue mini" data-fp-goto="${p.x}|${p.y}|${p.z}">🌀 วาร์ป</button>${canDel ? `<button class="btn bad mini" data-fp-a="plantRemove" data-id="${esc(p.id)}" data-confirm="ลบ${esc(p.name)}ของ ${esc(p.owner)}? (ไม่คืนเมล็ด)">🗑️ ลบ</button>` : ""}</div></td></tr>`).join("")
        || `<tr><td colspan="8" class="muted">${f.plants.length ? "ไม่พบต้นที่ตรงกับตัวกรอง" : "ยังไม่มีต้นที่ปลูกอยู่"}</td></tr>`}</table></div>`;
  }

  // =====================================================================
  // ⚙️ ตั้งค่าฟาร์ม
  // =====================================================================
  const FX_CAT_TH = { weather: "🌧️ อากาศ", water: "💧 น้ำ", magic: "✨ เวทมนตร์", ambient: "🍃 บรรยากาศ", smoke: "💨 ควัน", fire: "🔥 ไฟ", explosions: "💥 ระเบิด" };
  /** ช่องเลือกเอฟเฟกต์ของเกม (Fx.catalog) แบ่งหมวด · first = หมวดที่ขึ้นก่อน */
  function fxOpts(sel, none, first) {
    const list = F().fx || [];
    const cats = [...new Set([...(first || []), ...list.map((x) => x.cat)])].filter((c) => list.some((x) => x.cat === c));
    const known = !sel || list.some((x) => x.path === sel);
    return `<option value="">${esc(none)}</option>${known ? "" : `<option value="${esc(sel)}" selected>(วางเอง) ${esc(shortName(sel))}</option>`}${cats.map((c) => `<optgroup label="${esc(FX_CAT_TH[c] || c)}">${list.filter((x) => x.cat === c).map((x) => `<option value="${esc(x.path)}" ${x.path === sel ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>`).join("")}`;
  }
  // วางชื่อไฟล์เอฟเฟกต์เอง (ตัวที่ไม่อยู่ในรายการของ ArcaneMP)
  const fxPath = (attr) => `<input class="fp-fxp" ${attr} value="" placeholder="หรือวาง path เอง: /Game/…/NS_ชื่อ.NS_ชื่อ" autocomplete="off" spellcheck="false">`;
  const fxName = (path) => { const x = (F().fx || []).find((y) => y.path === path); return x ? x.name : shortName(path); };
  const HOLD_COL = [["gold", "ทอง", "#f3d58e"], ["green", "เขียว", "#4ade80"], ["blue", "ฟ้า", "#5fd4e8"], ["white", "ขาว", "#ffffff"]];
  const holdCol = (h) => (/^#[0-9a-f]{6}$/i.test(String(h.hex || "")) ? h.hex : (HOLD_COL.find((x) => x[0] === h.color) || HOLD_COL[0])[2]);
  // v2.6.5 แถบสี 24 สี (วงล้อสี) สำหรับเลือกสีเอง
  const HUE = Array.from({ length: 24 }, (_, i) => { const hh = i * 15, S2 = 0.8, L = 0.62, k = (n) => (n + hh / 30) % 12, A2 = S2 * Math.min(L, 1 - L), f = (n) => Math.round(255 * (L - A2 * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, "0"); return "#" + f(0) + f(8) + f(4); });
  let lblPv = "hv";
  function holdPreview(h) {
    const col = holdCol(h), rs = Number(h.ringSz) || 1, rw = [1.5, 2.5, 4][(Number(h.ringW) || 2) - 1] || 2.5;
    const raw = String(h.text || "").trim();
    const text = (!raw || raw === "F ค้าง 🌾 เก็บเกี่ยว" ? "เก็บ {ชื่อ}" : raw).replace(/^\s*F(\s+|$)/i, "").replace(/\{ชื่อ\}/g, "แมนเดรก");
    const bg = h.bg === "image" && h.bgImage ? `background-image:url('${esc(imgUrl(h.bgImage))}')` : "";
    const kl = String((setDraft && setDraft.keys && (setDraft.keys.harvest || setDraft.keys.act)) || "f");
    const key = `<kbd style="border-color:${col};color:${col}">${esc(kl.length === 1 ? kl.toUpperCase() : kl.replace(/^key/i, "").toUpperCase())}</kbd>`;
    return `<div class="fp-hold hb-${h.bg}" style="${bg}">${h.style === "ring" ? `<span class="kr" style="--hc:${col};--rs:${rs};--rw:${rw}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" class="bg"/><circle cx="18" cy="18" r="16" class="fg" pathLength="100" style="stroke-dasharray:60 100"/></svg>${key}</span>` : key} ${esc(text)}
      ${h.style === "bar" ? `<div class="hold"><i style="width:60%;background:${col}"></i></div>` : ""}</div>`;
  }
  // v2.3.4 ตั้งค่าฟาร์ม แบ่งเป็นแท็บย่อย (ดูทีละเรื่อง) · ปุ่มบันทึกติดล่างจอ
  const SET_TABS = [["mana", "🔷 มานา & ปุ๋ย"], ["can", "🫖 บัวรดน้ำ"], ["hv", "🧺 เก็บเกี่ยว"], ["bin", "🪣 ถังหมักปุ๋ย"], ["lbl", "🏷️ ป้าย & ปุ่ม"], ["gen", "⚙️ ทั่วไป"]];
  const FAB = { yield: ["🌾 ผลผลิต ×", "", 1.5, 0.1, 10, 0.1, "ได้ของมากขึ้น"], speed: ["⏩ โตเร็วขึ้น", "%", 20, 0, 90, 5, "ลดเวลาโตทุกขั้น"], seed: ["🌱 คืนเมล็ดเพิ่ม +", "%", 10, 0, 100, 5, "บวกกับโอกาสคืนเมล็ดของพืช"], keep: ["⏳ อยู่ได้นานขึ้น +", "นาที", 30, 0, 10080, 5, "โตเต็มแล้วหายช้าลง"] };
  // v2.6.6 ความสามารถแบบเอฟเฟกต์ [ชื่อ, ชนิดตัวเลือก (หมวดเอฟเฟกต์เกม หรือ set = ชุดจากคลัง), ทำอะไร]
  const FAB_FX = { water: ["💧 สายน้ำพิเศษ", "water", "เปลี่ยนสายน้ำตอนรดของปุ๋ยนี้ (เช่น ประกายทอง)"], done: ["✨ เอฟเฟกต์ตอนปลูกเสร็จ", "set", "ชุดจาก 🎬 คลังเอฟเฟกต์ ใช้แทนเอฟเฟกต์ปกติ"], stage: ["🌟 ประกายตอนโตขึ้นขั้น", "magic", "ขึ้นสั้นๆ ทุกครั้งที่ต้นโตขึ้นขั้น"], glow: ["💡 เรืองแสงค้าง", "magic", "เรืองแสงตลอดจนเก็บ"] };
  const FAB_FX_SHORT = { water: "💧 สายน้ำพิเศษ", done: "✨ เอฟเฟกต์ตอนปลูก", stage: "🌟 ประกายตอนโต", glow: "💡 เรืองแสง" };
  const abFx = (ab) => Object.keys(ab || {}).filter((k) => FAB_FX[k]).map((k) => FAB_FX_SHORT[k]);
  const abSum = (ab) => [...Object.entries(ab || {}).filter(([k]) => FAB[k]).map(([k, v]) => `${FAB[k][0].replace(/ [+×]$/, "")} ${k === "yield" ? `×${v}` : k === "keep" ? `+${v} นาที` : `${v}%`}`), ...abFx(ab)].join(" · ");
  const BAD_KEYS = ["t", "pageup", "page_up", "prior"];
  let setTab = "mana", fertOpen = -1;
  // v2.5.0 หน้าตาตามหน้าจำลอง: ตารางปุ๋ย (# · ชื่อ+ความสามารถ · รูป · ไอเท็ม · ลบ)
  function fertTable(s) {
    const used = (i) => Object.keys(s.ferts[i].ab || {});
    const head = `<div class="h c">#</div><div class="h">ชื่อปุ๋ย (ที่ผู้เล่นเห็น) · ความสามารถ</div><div class="h c">รูป</div><div class="h">ไอเท็มในกระเป๋า</div><div class="h c">ลบ</div>`;
    const row = (x, i) => {
      const ab = x.ab || {}, n = Object.keys(ab).length, open = fertOpen === i, odd = i % 2 ? " odd" : "";
      const kindSel = (k) => `<select data-fp-fabk="${i}:${k}" class="min">${[...Object.entries(FAB).map(([kk, dd]) => [kk, dd[0].replace(/ [+×]$/, "")]), ...Object.entries(FAB_FX).map(([kk, dd]) => [kk, dd[0]])].map(([kk, t]) => `<option value="${kk}" ${kk === k ? "selected" : ""} ${kk !== k && kk in ab ? "disabled" : ""}>${t}</option>`).join("")}</select>`;
      const abRows = Object.entries(ab).map(([k, v]) => {
        if (FAB_FX[k]) {   // v2.6.6 ความสามารถแบบเอฟเฟกต์
          const [, cat, what] = FAB_FX[k];
          const pick = cat === "set" ? fxSetSel(`data-fp-fabs="${i}:${k}"`, "fx", v, false) : `<select data-fp-fabs="${i}:${k}" data-search="1" style="flex:1;min-width:0">${fxOpts(v, "(เลือกเอฟเฟกต์)", [cat])}</select>`;
          return `${kindSel(k)}<div class="orow" style="margin:0;flex-wrap:nowrap;min-width:0">${pick}${cat === "set" ? editSet("fx") : ""}</div><span style="color:var(--m-mut)">${esc(what)}</span><button class="mdel" style="width:30px;height:28px" data-fp-fadel="${i}:${k}" title="เอาออก">✕</button>`;
        }
        const d = FAB[k] || ["?", "", 0, 0, 100, 1, ""];
        return `${kindSel(k)}
          <span class="olab"><input type="number" step="${d[5]}" min="${d[3]}" max="${d[4]}" data-fp-fab="${i}:${k}" value="${esc(v)}" class="min num" style="width:70px"><span style="color:var(--m-mut)">${esc(d[1])}</span></span><span style="color:var(--m-mut)">${esc(d[6])}</span><button class="mdel" style="width:30px;height:28px" data-fp-fadel="${i}:${k}" title="เอาออก">✕</button>`;
      }).join("");
      const img = x.image ? `<button class="mimg has" data-fp-imgpick="fert${i}" title="เปลี่ยนรูป"><img src="${esc(imgUrl(x.image))}" alt=""></button>` : `<button class="mimg" data-fp-imgpick="fert${i}" title="เลือกรูป · ยังไม่มีรูป">⛔</button>`;
      return `<div class="d c${odd}"><b style="color:var(--m-mut)">${i + 1}</b><span class="mord">${i > 0 ? `<button data-fp-fup="${i}" title="เลื่อนขึ้น">▲</button>` : ""}${i < s.ferts.length - 1 ? `<button data-fp-fdown="${i}" title="เลื่อนลง">▼</button>` : ""}</span></div>
        <div class="d w${odd}" style="height:84px"><input class="min name" data-fp-fert="${i}:label" value="${esc(x.label)}" maxlength="30" placeholder="ชื่อที่ผู้เล่นเห็น">
          <div style="display:flex;align-items:center;gap:8px;width:100%;min-width:0;height:28px"><button class="mopen ${open ? "on" : n ? "" : "bad"}" data-fp-fopen="${i}">${open ? "▾" : "▸"} ตั้งค่าขั้นสูง</button><span class="msum" title="${esc(abSum(ab))}" style="${n ? "" : "color:#ffb4ab"}">${n ? esc(abSum(ab)) : "⚠ ยังไม่มีความสามารถ · ปุ๋ยนี้จะไม่มีผล"}</span></div></div>
        <div class="d c${odd}">${img}</div>
        <div class="d${odd}"><select data-fp-fert="${i}:itemId" data-search="1" style="flex:1;min-width:0">${itemOpts(x.itemId, "(ไม่ใช้)")}</select></div>
        <div class="d c${odd}"><button class="mdel" data-fp-fdel="${i}" title="ลบปุ๋ยนี้">🗑️</button></div>
        ${open ? `<div class="x"><div style="display:grid;grid-template-columns:220px 240px 1fr 40px;gap:6px 10px;align-items:center;max-width:760px">
            <span style="color:var(--m-mut)">ความสามารถ</span><span style="color:var(--m-mut)">ค่า</span><span style="color:var(--m-mut)">ทำอะไร</span><span></span>${abRows}</div>
          ${n ? "" : `<div class="omut" style="margin:4px 0">ยังไม่มีความสามารถ · ปุ๋ยนี้จะไม่มีผลอะไร</div>`}
          ${used(i).length < Object.keys(FAB).length + Object.keys(FAB_FX).length ? `<div style="margin-top:8px"><button class="obtn alt mini" style="border-style:dashed;border-color:var(--cd9b46a, #d9b46a);color:var(--m-gold)" data-fp-faadd="${i}">+ เพิ่มความสามารถ</button></div>` : ""}
          <div class="omut">ต้นจำความสามารถของปุ๋ยตั้งแต่ตอนปลูก แก้ทีหลังมีผลกับต้นใหม่เท่านั้น</div></div>` : ""}`;
    };
    return `<div class="mgrid" style="grid-template-columns:52px minmax(360px,2.6fr) 70px minmax(220px,1fr) 60px">${head}
      ${s.ferts.map(row).join("") || `<div class="d" style="grid-column:1/-1;color:var(--m-mut)">ยังไม่มีปุ๋ย · ผู้เล่นปลูกได้โดยไม่ต้องใส่ปุ๋ย</div>`}</div>
      <div class="orow" style="margin-top:10px">${s.ferts.length < 30 ? `<button class="obtn gold" data-fp-fadd="1">+ เพิ่มปุ๋ย</button>` : `<span class="omut" style="margin:0">ปุ๋ยได้สูงสุด 30 ชนิด</span>`}<span class="omut" style="margin:0;flex:1;min-width:300px">ความสามารถ: 🌾 ผลผลิต × · ⏩ โตเร็วขึ้น % · 🌱 คืนเมล็ดเพิ่ม % · ⏳ อยู่ได้นานขึ้น นาที · 💧 สายน้ำพิเศษ · ✨ เอฟเฟกต์ตอนปลูกเสร็จ · 🌟 ประกายตอนโตขึ้นขั้น · 💡 เรืองแสงค้าง · ลำดับในตาราง = ลำดับที่ผู้เล่นเห็นในหน้าต่างปลูก · รูปที่เลือกจะใส่ให้ไอเท็มในกระเป๋าด้วย · ลบปุ๋ยแล้ว ต้นที่ใส่ปุ๋ยนั้นไปแล้วยังได้ผลตามเดิม</span></div>`;
  }

  // v3.8.0 🪣 ถังหมักปุ๋ย: ถังในแมพ (บันทึกทันที) + สูตรทำปุ๋ย (บันทึกพร้อมการตั้งค่า)
  const itemName = (id) => { const it = items().find((x) => x.id === id); return it ? it.label : id || "?"; };
  const hm = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`; };
  function binTab(s, f) {
    s.compost = { text: "หมักปุ๋ย", perPlayer: 1, recipes: [], ...(s.compost || {}) };
    const cp = s.compost, now = Date.now(), bins = f.bins || [];
    const bl = { zCm: 120, promptZ: 100, near: 0.85, far: 1, rangeM: 10, ...(cp.label || {}) };   // v3.10.0 ป้ายถัง
    const binRow = (b, i) => {
      const odd = i % 2 ? " odd" : "", j = b.job;
      const st = !j ? `<span style="color:var(--m-mut)">ว่าง</span>` : b.ready ? `✅ เสร็จแล้ว · ${esc(j.ownerName || "?")} · ${esc(itemName(j.out))} ${j.n} ถุง` : `⏳ ${esc(j.ownerName || "?")} หมัก ${esc(itemName(j.out))} · อีก ${hm(j.readyAt - now)}`;
      return `<div class="d${odd}" style="display:block"><input class="min name" data-fp-binname="${esc(b.id)}" value="${esc(b.name)}" maxlength="40">
          <div class="orow" style="margin:4px 0 0;flex-wrap:nowrap;gap:4px"><button class="pill ${b.ownModel !== "none" ? "on" : ""}" data-fp-binnone="${esc(b.id)}:0" title="มีโมเดลถัง">🪣 มีโมเดล</button><button class="pill ${b.ownModel === "none" ? "on" : ""}" data-fp-binnone="${esc(b.id)}:1" title="ไม่สร้างโมเดล แต่งจุดเองด้วยของตกแต่ง · ป้ายและปุ่ม F ยังอยู่">📍 จุดอย่างเดียว</button></div>
          ${b.ownModel === "none" ? "" : `<input class="min" style="width:100%;margin-top:4px;font-size:11px" data-fp-binmodel="${esc(b.id)}" value="${esc(b.ownModel || "")}" placeholder="โมเดลของถังนี้ (ว่าง = ใช้โมเดลกลาง)" title="พาธโมเดลเต็ม /Game/...  เว้นว่าง = ใช้โมเดลกลางด้านล่าง">`}</div>
        <div class="d${odd}" style="color:var(--m-mut);font-size:12px">${Math.round(b.x)}, ${Math.round(b.y)}, ${Math.round(b.z)} · ${esc(b.areaId || "Overland")}</div>
        <div class="d${odd}"><input type="number" step="0.1" min="0.05" max="10" class="min num" style="width:64px" data-fp-binscale="${esc(b.id)}" value="${esc(b.scale || 1)}"></div>
        <div class="d${odd}">${st}</div>
        <div class="d${odd}" style="gap:6px"><button class="obtn alt mini" data-fp-binhere="${esc(b.id)}" title="ย้ายถังมาตรงหน้าตัวเอง">📍 ย้ายมาหน้าตัว</button><button class="obtn alt mini" data-fp-binping="${esc(b.id)}" title="ขึ้นถังเล็กที่จุดนี้ 15 วินาที ไว้ดูว่าจุดอยู่ตรงไหน">👁️ ชี้จุด</button>${j ? `<button class="obtn alt mini" data-fp-binclear="${esc(b.id)}" title="ล้างของในถัง (ไม่คืนของ)">🧹 ล้าง</button>` : ""}<button class="mdel" data-fp-bindel="${esc(b.id)}" title="ลบถังนี้">🗑️</button></div>`;
    };
    const ingRow = (r, ri) => (r.ings || []).map((g, gi) => `<div class="orow" style="margin:0 0 4px;flex-wrap:nowrap"><select data-fp-cpi="${ri}:${gi}:itemId" data-search="1" style="flex:1;min-width:0">${itemOpts(g.itemId, "(เลือกของ)")}</select>
        <span class="olab">× <input type="number" min="1" max="99" class="min num" style="width:56px" data-fp-cpi="${ri}:${gi}:n" value="${esc(g.n)}"></span><button class="mdel" style="width:30px;height:28px" data-fp-cpidel="${ri}:${gi}" title="เอาออก">✕</button></div>`).join("");
    const rRow = (r, i) => {
      const odd = i % 2 ? " odd" : "";
      return `<div class="d c${odd}"><b style="color:var(--m-mut)">${i + 1}</b></div>
        <div class="d w${odd}"><input class="min name" data-fp-cpr="${i}:label" value="${esc(r.label)}" maxlength="30" placeholder="ชื่อสูตร (ว่าง = ชื่อปุ๋ยที่ได้)"></div>
        <div class="d w${odd}" style="display:block">${ingRow(r, i)}${(r.ings || []).length < 4 ? `<button class="obtn alt mini" style="border-style:dashed" data-fp-cpiadd="${i}">+ เพิ่มของ</button>` : ""}</div>
        <div class="d${odd}"><span class="olab"><input type="number" min="0.1" step="1" class="min num" style="width:70px" data-fp-cpr="${i}:min" value="${esc(r.min)}"> นาที</span></div>
        <div class="d w${odd}"><div class="orow" style="margin:0;flex-wrap:nowrap"><select data-fp-cpr="${i}:out" data-search="1" style="flex:1;min-width:0">${itemOpts(r.out, "(เลือกปุ๋ย)")}</select>
          <span class="olab">× <input type="number" min="1" max="99" class="min num" style="width:56px" data-fp-cpr="${i}:n" value="${esc(r.n)}"></span></div></div>
        <div class="d c${odd}"><button class="mdel" data-fp-cprdel="${i}" title="ลบสูตรนี้">🗑️</button></div>`;
    };
    return `<div class="ob"><h3>🪣 ถังในแมพ <small>· ${bins.length} ถัง · ผู้เล่นกด ${esc(String((s.keys && s.keys.plant) || "f").toUpperCase())} ที่ถังเพื่อหมักปุ๋ย</small></h3>
        ${bins.length ? `<div class="mgrid" style="grid-template-columns:minmax(160px,1fr) 220px 90px minmax(240px,1.4fr) 330px"><div class="h">ชื่อถัง</div><div class="h">ตำแหน่ง</div><div class="h">ขนาด</div><div class="h">ในถังตอนนี้</div><div class="h"></div>${bins.map(binRow).join("")}</div>` : `<div class="omut">ยังไม่มีถัง · เดินไปจุดที่อยากวางแล้วกดปุ่มด้านล่าง</div>`}
        <div class="orow" style="margin-top:10px"><button class="obtn gold" data-fp-binadd="1">+ วางถังตรงหน้าฉัน</button><span class="omut" style="margin:0">ชื่อ/ขนาด/ย้าย/ลบ ถังมีผลทันที ไม่ต้องกดบันทึก · ชื่อถังใช้ในข้อความแจ้งตอนถูกขโมย</span></div></div>
      <div class="ob"><h3>🧪 สูตรทำปุ๋ย <small>· ใส่ของได้สูงสุด 4 อย่าง · ถังไหนก็ใช้สูตรเดียวกัน</small></h3>
        <div class="mgrid" style="grid-template-columns:44px minmax(160px,1fr) minmax(300px,1.6fr) 120px minmax(260px,1.3fr) 56px"><div class="h c">#</div><div class="h">ชื่อสูตร</div><div class="h">ของที่ต้องใส่</div><div class="h">เวลาหมัก</div><div class="h">ได้ปุ๋ย</div><div class="h c">ลบ</div>
          ${cp.recipes.map(rRow).join("") || `<div class="d" style="grid-column:1/-1;color:var(--m-mut)">ยังไม่มีสูตร · ผู้เล่นกดที่ถังจะขึ้นว่ายังไม่มีสูตร</div>`}</div>
        <div class="orow" style="margin-top:10px">${cp.recipes.length < 20 ? `<button class="obtn gold" data-fp-cpradd="1">+ เพิ่มสูตร</button>` : `<span class="omut" style="margin:0">สูตรได้สูงสุด 20 สูตร</span>`}</div></div>
      <div class="ob"><h3>⚙️ กติกา</h3><div class="mflex">
        ${`<div class="mkv w"><span class="k">ข้อความปุ่มที่ถัง</span><input class="oin" style="width:160px" maxlength="30" data-fp-cps="text" value="${esc(cp.text)}"></div>`}
        ${`<div class="mkv w"><span class="k">หมักพร้อมกันได้ต่อคน</span><span class="olab"><input type="number" min="1" max="20" class="oin" data-fp-cps="perPlayer" value="${esc(cp.perPlayer)}"> ถัง</span></div>`}
        ${`<div class="mkv w" style="flex:1 1 100%"><span class="k">โมเดลถังกลาง</span><span class="olab"><button class="pill ${cp.model !== "none" ? "on" : ""}" data-fp-cpnone="0">🪣 มีโมเดล</button><button class="pill ${cp.model === "none" ? "on" : ""}" data-fp-cpnone="1" title="ถังที่ไม่ได้ตั้งโมเดลเองจะเป็นจุดเปล่า">📍 จุดอย่างเดียว</button></span>${cp.model === "none" ? "" : `<input class="oin" style="flex:1;min-width:320px" data-fp-cps="model" value="${esc(cp.model || f.binDefault || "")}" placeholder="${esc(f.binDefault || "")}">`}</div>`}</div>
        <div class="omut">📍 จุดอย่างเดียว = ไม่สร้างโมเดลถัง (ไม่มีป้ายของเกมหรือเสียงติดมา) แต่ป้าย สถานะ และปุ่ม ${esc(String((s.keys && s.keys.plant) || "f").toUpperCase())} ยังอยู่ · เอาของตกแต่งจากคลังของตกแต่งมาวางทับจุดเอง · ย้ายของแต่งแล้วต้องกด 📍 ย้ายมาหน้าตัว ให้จุดตามไปด้วย · กด 👁️ ชี้จุด เพื่อดูว่าจุดอยู่ตรงไหน</div>
        <div class="omut">1 ถังใช้ได้ทีละคน · หมักเสร็จแล้วกด${esc(String((s.keys && s.keys.harvest) || "f").toUpperCase())}ค้างเก็บ · คนอื่นเก็บ (ขโมย) ได้ตามกติกา "ใครเก็บได้" ในแท็บ 🧺 เก็บเกี่ยว และเจ้าของได้ข้อความแจ้ง · เวลานับต่อแม้ออกเกมหรือรีสตาร์ทเซิร์ฟ</div>
        <div class="omut">ค่าเริ่มต้นคือถังหมักของห้องสมุนไพร · เว้นว่าง = ค่าเริ่มต้น · ถังที่ตั้งโมเดลเองในตารางด้านบนจะใช้ของถังนั้น</div></div>
      <div class="ob"><h3>🏷️ ป้ายบนถัง <small>· ตั้งให้ป้ายของเราทับป้ายของเกมพอดี</small></h3><div class="mflex">
        ${`<div class="mkv w"><span class="k">ความสูงป้าย</span><span class="olab"><input type="number" step="5" min="-200" max="1000" class="oin" data-fp-cpl="zCm" value="${esc(bl.zCm)}"> ซม. จากฐานถัง</span></div>`}
        ${`<div class="mkv w"><span class="k">ความสูงปุ่ม ${esc(String((s.keys && s.keys.plant) || "f").toUpperCase())}</span><span class="olab"><input type="number" step="5" min="-200" max="1000" class="oin" data-fp-cpl="promptZ" value="${esc(bl.promptZ)}"> ซม. จากฐานถัง</span></div>`}
        ${`<div class="mkv w"><span class="k">ขนาดตอนยืนใกล้</span><span class="olab"><input type="number" step="0.05" min="0.2" max="4" class="oin" data-fp-cpl="near" value="${esc(bl.near)}"> เท่า</span></div>`}
        ${`<div class="mkv w"><span class="k">ขนาดตอนยืนไกล</span><span class="olab"><input type="number" step="0.05" min="0.2" max="4" class="oin" data-fp-cpl="far" value="${esc(bl.far)}"> เท่า</span></div>`}
        ${`<div class="mkv w"><span class="k">ระยะที่ป้ายขึ้น</span><span class="olab"><input type="number" step="1" min="1" max="50" class="oin" data-fp-cpl="rangeM" value="${esc(bl.rangeM)}"> ม.</span></div>`}</div>
        <div class="omut">ป้ายจะค่อยๆ เปลี่ยนขนาดจาก "ใกล้" (ยืนห่าง 1.5 ม.) ไปเป็น "ไกล" (สุดระยะที่ป้ายขึ้น) · กดบันทึกแล้วเดินเข้าใกล้-ถอยออกจากถังเพื่อดู · ลองปิดป้ายของเกม: พิมพ์ /binprobe ในแชตใกล้ถัง</div></div>
      ${(() => { const q = { on: true, giveAll: true, fx: "", rangeM: 15, cd: 2, ...(s.aqua || {}) };   // v3.11.0 คาถา Aguamenti
        return `<div class="ob"><h3>💧 คาถา Aguamenti <small>· ร่ายใส่ต้นที่ขึ้น 💧 เพื่อรดน้ำ</small></h3><div class="mflex">
        <div class="mkv w"><span class="k">สร้างคาถา</span><span class="olab"><button class="pill ${q.on ? "on" : ""}" data-fp-aqt="on:1">เปิด</button><button class="pill ${!q.on ? "on" : ""}" data-fp-aqt="on:0">ปิด</button></span></div>
        <div class="mkv w"><span class="k">ให้คาถา</span><span class="olab"><button class="pill ${q.giveAll ? "on" : ""}" data-fp-aqt="giveAll:1">ทุกคน</button><button class="pill ${!q.giveAll ? "on" : ""}" data-fp-aqt="giveAll:0">แอดมินให้เองในหน้าสกิล</button></span></div>
        <div class="mkv w" style="flex:1 1 100%"><span class="k">ใครรดน้ำได้</span><span class="olab"><button class="pill ${q.who !== "all" ? "on" : ""}" data-fp-aqw="owner">เฉพาะคนปลูก</button><button class="pill ${q.who === "all" ? "on" : ""}" data-fp-aqw="all">ทุกคน</button></span></div>
        <div class="mkv w"><span class="k">ยิงได้ไกล</span><span class="olab"><input type="number" min="3" max="40" class="oin" data-fp-aq="rangeM" value="${esc(q.rangeM)}"> ม.</span></div>
        <div class="mkv w"><span class="k">ร่ายซ้ำได้ทุก</span><span class="olab"><input type="number" min="0" max="60" step="0.5" class="oin" data-fp-aq="cd" value="${esc(q.cd)}"> วินาที</span></div>
        <div class="mkv w" style="flex:1 1 100%"><span class="k">เอฟเฟกต์น้ำ</span><input class="oin" style="flex:1;min-width:320px" data-fp-aq="fx" value="${esc(q.fx)}" placeholder="${esc(f.waterAuto || "เว้นว่าง = หาเอฟเฟกต์น้ำให้เอง")}"></div></div>
        <div class="omut">ใช้กับพืชที่ตั้ง "💧 ต้องรดน้ำ" ในหน้าพืช · คาถาอยู่ในหมวดใช้งานทั่วไปของหน้าสกิล (ต้องมี Portkey_Skills 1.20.0+) · ผู้เล่นต้องลากคาถาลงแถบเอง · เปลี่ยนเอฟเฟกต์แล้วออกเกมเข้าใหม่ถึงเห็น</div></div>`; })()}${nightBoxes(s)}`;
  }
  // v3.15.0 ✍️ ลากเส้นรูนก่อนปลูก · 🐾 โนมมากินพืชกลางคืน
  const RUNE_PATS = [["arc", "⌒ โค้ง"], ["s", "S"], ["zig", "ซิกแซก"], ["loop", "◯ วง"], ["v", "V"], ["wave", "〰️ คลื่น"]];
  const RUNE_TOLS = [[100, "ง่ายมาก"], [70, "ง่าย"], [50, "ปกติ"]];
  function nightBoxes(s) {
    const r = { on: true, tol: 70, pats: RUNE_PATS.map((x) => x[0]), ...(s.rune || {}) }, g = { on: true, who: "owner", everyMin: 3, chance: 25, sec: 60, safeM: 4, eatPct: 50, ...(s.gnome || {}) };
    const num = (k, v, lo, hi, step, unit) => `<span class="olab"><input type="number" min="${lo}" max="${hi}" step="${step}" class="oin" data-fp-gn="${k}" value="${esc(v)}"> ${unit}</span>`;
    return `<div class="ob"><h3>✍️ ลากเส้นรูนก่อนปลูก <small>· กิมมิคเฉยๆ ไม่มีโบนัส ไม่จับเวลา · ลากผ่านแล้วต้นลงกระถางพร้อมบัว/ฝนตามที่ตั้งไว้</small></h3><div class="mflex">
        <div class="mkv w"><span class="k">ลากเส้นก่อนปลูก</span><span class="olab"><button class="pill ${r.on ? "on" : ""}" data-fp-rut="on:1">เปิด</button><button class="pill ${!r.on ? "on" : ""}" data-fp-rut="on:0">ปิด</button></span></div>
        <div class="mkv w" style="flex:1 1 100%"><span class="k">ความกว้างเส้น</span><span class="olab">${RUNE_TOLS.map(([v, l]) => `<button class="pill ${Number(r.tol) === v ? "on" : ""}" data-fp-rutol="${v}">${l}</button>`).join("")}</span></div>
        <div class="mkv w" style="flex:1 1 100%"><span class="k">ลายที่สุ่มได้</span><span class="olab">${RUNE_PATS.map(([k, l]) => `<button class="pill ${(r.pats || []).includes(k) ? "on" : ""}" data-fp-rupat="${k}">${l}</button>`).join("")}</span></div></div>
        <div class="omut">ผู้เล่นกดเริ่มปลูก → ลากเมาส์ตามเส้นจุดสีทองจากดาว ✦ จนสุดเส้น · ปล่อยกลางทาง/หลุดเส้น = ลองใหม่ได้ไม่จำกัด · Esc = ยกเลิก เมล็ดไม่หาย · ปิดเฉพาะบางพืชได้ในหน้าพืช</div></div>
      <div class="ob"><h3>🐾 โนมมากินพืชกลางคืน <small>· ต้องมี Portkey_Gnome 0.4.0+ · ใช้โมเดลโนมตัวเดียวกับสวนโนม</small></h3><div class="mflex">
        <div class="mkv w"><span class="k">โนมบุกแปลง</span><span class="olab"><button class="pill ${g.on ? "on" : ""}" data-fp-gnt="on:1">เปิด</button><button class="pill ${!g.on ? "on" : ""}" data-fp-gnt="on:0">ปิด</button></span></div>
        <div class="mkv w" style="flex:1 1 100%"><span class="k">ใครไล่ได้</span><span class="olab"><button class="pill ${g.who !== "all" ? "on" : ""}" data-fp-gnt="who:owner">เฉพาะเจ้าของต้น</button><button class="pill ${g.who === "all" ? "on" : ""}" data-fp-gnt="who:all">ทุกคน</button></span></div>
        <div class="mkv w"><span class="k">ลุ้นทุก</span>${num("everyMin", g.everyMin, 0.5, 120, 0.5, "นาที")}</div>
        <div class="mkv w"><span class="k">โอกาสโนมมา</span>${num("chance", g.chance, 0, 100, 1, "% ต่อกระถาง")}</div>
        <div class="mkv w"><span class="k">เวลาไล่</span>${num("sec", g.sec, 10, 600, 5, "วินาที")}</div>
        <div class="mkv w"><span class="k">ต้องขว้างให้ห่างกระถาง</span>${num("safeM", g.safeM, 1, 30, 0.5, "เมตร")}</div>
        <div class="mkv w"><span class="k">ไล่ไม่ทัน ผลผลิตหาย</span>${num("eatPct", g.eatPct, 0, 100, 5, "%")}</div></div>
        <div class="omut">เฉพาะกลางคืน (18:00-06:00 ในเกม) กับกระถางที่ปลูกพืชกลางคืน · โนมโผล่ข้างกระถาง เจ้าของได้ข้อความเตือน · กด F จับ แล้วคลิกซ้ายขว้างให้ไกลพอ = โนมวิ่งหนี · ไม่มีของตก เก็บเข้ากระเป๋าไม่ได้ · ต้นละครั้ง · ลองได้ทันทีด้วยคำสั่ง <b>/gnomeraid</b> ข้างกระถาง</div></div>`;
  }
  const animName = (path) => { const x = ((F().library || {}).anims || []).find((y) => y.path === path); return x ? x.name : shortName(path); };
  function settingsPage() {
    const f = F();
    if (!setDraft) setDraft = clone(f.settings);
    const s = setDraft, c = s.can, h = s.harvest;
    s.label = s.label || { zCm: 40, scale: 1 }; s.prompt = s.prompt || { scale: 1 };
    s.ferts = Array.isArray(s.ferts) ? s.ferts : [];
    s.keys = { act: "f", ...(s.keys || {}) }; s.keys.plant = s.keys.plant || s.keys.act; s.keys.harvest = s.keys.harvest || s.keys.act;
    h.steal = { on: true, name: "show", offline: true, ...(h.steal || {}) }; h.got = { on: true, sec: 4, ...(h.got || {}) };
    const SCALES = [0.8, 1, 1.3, 1.6];
    const pill = (on, attr, t) => `<button class="mp ${on ? "on" : ""}" ${attr}>${t}</button>`;
    const kv = (k, v, w) => `<div class="mkv${w ? " w" : ""}"><span class="k">${k}</span>${v}</div>`;
    const sumCard = (t, rows) => `<div class="msum-card"><div class="t">${t}</div>${rows.map(([k, v]) => `<div class="r"><span>${k}</span><b>${v}</b></div>`).join("")}</div>`;
    const keyWarn = (k) => (BAD_KEYS.includes(String(k || "").toLowerCase()) ? `<span class="fp-warn">⚠ ชนกับปุ่มของสคริปต์อื่น</span>` : "");
    const tabs = `<div class="mtabs">${SET_TABS.map(([k, t]) => `<button class="${setTab === k ? "on" : ""}" data-fp-settab="${k}">${t}</button>`).join("")}</div>`;
    let body = "";
    if (setTab === "mana") {
      const ZI = { s: "🌱 เล็ก", m: "🌿 กลาง", l: "🌳 ใหญ่" };
      body = `<div class="ob"><h3>🔷 มานาที่ใช้ปลูก (จากระบบ Status)</h3>
        <div class="mgrid" style="grid-template-columns:140px 260px;margin-bottom:6px"><div class="h">ขนาดพืช</div><div class="h">มานาที่ใช้</div>
          ${SIZES.map((z, i) => `<div class="d${i % 2 ? " odd" : ""}"><span class="mpill">${ZI[z] || SIZE_TH[z]}</span></div><div class="d${i % 2 ? " odd" : ""}"><input type="number" min="0" class="min num" data-fp-mana="${z}" value="${esc(s.manaBySize[z])}"><span style="color:var(--m-mut)">มานา ต่อ 1 ต้น</span></div>`).join("")}</div>
        <div class="omut">ใช้ = มานาตามขนาด × จำนวนต้น · มานาไม่พอแม้ 1 ต้นจะเปิดหน้าต่างปลูกไม่ได้ · ${f.statusOn ? "✅ เจอ หลอดมานา (sixski-hud) แล้ว" : "⚠ ยังไม่มีหลอดมานา (sixski-hud) ตอนนี้ปลูกได้โดยไม่ใช้มานา"}</div></div>
      <div class="ob"><h3>🧪 ปุ๋ย <small>· ต้องใส่อย่างใดอย่างหนึ่ง 1 ถุงต่อ 1 ต้น</small></h3>${fertTable(s)}</div>`;
    }
    if (setTab === "can") {
      const known = (f.canModels || []).find((m) => m.path === c.model);
      const model = !c.model ? "(ไม่ใช้บัว)" : known ? known.name : c.model === f.canDefault ? "บัวห้องต้องประสงค์" : shortName(c.model);
      const water = c.fx ? fxName(c.fx) : `อัตโนมัติ${f.waterAuto ? `: ${fxName(f.waterAuto)}` : " (ไม่เจอเอฟเฟกต์น้ำ)"}`;
      body = `<div class="ob"><h3>🫖 บัวลอยรดน้ำ (ตอนกดปลูก)</h3>
        <div class="omut" style="margin:0 0 10px">ค่าปัจจุบัน (ดูอย่างเดียว) · แก้ในหน้าต่าง "ตั้งค่าบัวรดน้ำในเกม" แล้วกดบันทึกจากในเกมได้เลย</div>
        <div class="mflex" style="margin-bottom:12px">
          ${sumCard("🫖 ตัวบัว", [["โมเดล", esc(model)], ["ขนาด", `×${esc(c.scale)}`], ["เอียงหัวบัว", `${esc(c.tilt)}°`]])}
          ${sumCard("💧 สายน้ำ", c.noWater ? [["เอฟเฟกต์", "(ไม่ใช้สายน้ำ)"]] : [["เอฟเฟกต์", esc(water)], ["ขนาด", `×${esc(c.fxScale)}`], ["เอียง", `${esc(c.wTilt || 0)}°`]])}
          ${sumCard("⏱ เวลา", !c.model && c.noWater ? [["รดนาน", "ปลูกทันที (ไม่ใช้บัวและสายน้ำ)"]] : [["รดนาน", `${esc(c.sec)} วิ + ${esc(c.per || 0)}/ต้น`], ["4 ต้น", `${Math.min(15, Math.round((Number(c.sec) + 3 * Number(c.per || 0)) * 10) / 10)} วิ`], ["สูงสุด", "15 วิ"]])}
          ${sumCard("🎬 ท่าตอนปลูก", (c.sets || {}).anim ? [["ชุดท่าทาง", esc(setName("anim", c.sets.anim))]] : [["ท่า", c.clip ? esc(animName(c.clip)) : "(ไม่ใช้)"], ["ท่านาน", `${esc(c.clipSec)} วินาที`]])}
          ${sumCard("✨ เสียง & เอฟเฟกต์", [["ชุดเสียง", esc(setName("snd", (c.sets || {}).snd))], ["ตอนปลูกเสร็จ", esc(setName("fx", (c.sets || {}).done))]])}
          ${sumCard("📦 ของ (v2.7.0)", [["ของในมือ", esc(setName("hand", (c.sets || {}).hand))], ["ของโผล่", esc(setName("obj", (c.sets || {}).obj))], ["🧩 ชุดรวม", esc(setName("combo", (c.sets || {}).combo))]])}
        </div>
        <div class="orow"><button class="obtn gold big" data-fp-canset="1">👁 ตั้งค่าบัวรดน้ำในเกม (ย่อหน้าต่าง)</button><button class="obtn blue" data-fp-trycan="1">▶ ลองรดน้ำตรงหน้า (ย่อหน้าต่าง)</button>
          <span class="omut" style="margin:0">ตำแหน่งบัว: ลอยฝั่งคนปลูกเสมอ และหันหัวเข้ากลางกระถาง ไม่ว่าพร็อพจะหมุนไปทางไหน · บัวขยับด้วยการส่งตำแหน่งทุก 0.1 วินาที อาจกระตุกบ้าง${(() => { const own = (F().templates || []).filter((t) => t.can); return `<br>แม่แบบที่ตั้งบัวเฉพาะ: ${own.length ? `${own.length} แบบ (${own.slice(0, 3).map((t) => esc(t.name)).join(", ")}${own.length > 3 ? " …" : ""})` : "ไม่มี"} · ตั้งได้ที่ 📋 แม่แบบกระถาง`; })()}</span></div></div>`;
    }
    if (setTab === "can") {   // v3.13.0 🧪 แบบรดน้ำ: บัวรดน้ำ / ฝนของเกม + เอฟเฟกต์ใส่ปุ๋ยของเกม
      const rn = { size: "Small_Plant", f: 0, r: 0, u: 0, sec: 4, plant: "Mandrake", clip: "", clipSec: 3, ...(c.rain || {}) }, rainy = c.style === "rain";
      const gf = { on: false, id: "MooncalfDungFertilizer", sec: 7, ...(s.gfert || {}) };
      const SZ = [["Small_Plant", "เล็ก"], ["Medium_Plant", "กลาง"], ["Large_Plant", "ใหญ่"]];
      const numIn = (k, v, lo, hi, step, unit) => `<span class="olab"><input type="number" min="${lo}" max="${hi}" step="${step}" class="oin" data-fp-rn="${k}" value="${esc(v)}"> ${unit}</span>`;
      body += `<div class="ob"><h3>🌧️ แบบรดน้ำ <small>· 🧪 ทดลอง</small></h3><div class="mflex">
        <div class="mkv w"><span class="k">ใช้แบบ</span><span class="olab"><button class="pill ${!rainy ? "on" : ""}" data-fp-rst="style:can">🪣 บัวรดน้ำ</button><button class="pill ${rainy ? "on" : ""}" data-fp-rst="style:rain">🌧️ ฝนของเกม 🧪</button></span></div></div>
        ${rainy ? `<div class="mflex">
          <div class="mkv w"><span class="k">ขนาดกระถางเกม</span><span class="olab">${SZ.map(([k, t]) => `<button class="pill ${rn.size === k ? "on" : ""}" data-fp-rst="size:${k}">${t}</button>`).join("")}</span></div>
          <div class="mkv w"><span class="k">ขยับ หน้า-หลัง</span>${numIn("f", rn.f, -500, 500, 5, "ซม. (บวก = ไปทางคนปลูก)")}</div>
          <div class="mkv w"><span class="k">ขยับ ซ้าย-ขวา</span>${numIn("r", rn.r, -500, 500, 5, "ซม. (บวก = ขวา)")}</div>
          <div class="mkv w"><span class="k">ขยับ สูง-ต่ำ</span>${numIn("u", rn.u, -500, 500, 5, "ซม. (ลบ = จมลง)")}</div>
          <div class="mkv w"><span class="k">ฝนขึ้นนาน</span>${numIn("sec", rn.sec, 1, 20, 0.5, "วินาที แล้วเอากระถางเกมออก")}</div>
          <div class="mkv w"><span class="k">พืชที่ใช้ปลุกฝน</span><span class="olab"><input class="oin" data-fp-rn="plant" value="${esc(rn.plant)}" placeholder="Mandrake"> (ชื่อพืชของเกม ดูด้วย /herbprobe list)</span></div>
          <div class="mkv w" style="flex:1 1 100%"><span class="k">ท่าตัวละคร (แบบฝน)</span><input class="oin" style="flex:1;min-width:320px" data-fp-rn="clip" value="${esc(rn.clip)}" placeholder="เว้นว่าง = ไม่ทำท่า · วางพาธท่า /Game/... (เช่นท่าร่ายไม้)"></div>
          <div class="mkv w"><span class="k">ท่านาน</span>${numIn("clipSec", rn.clipSec, 0.5, 15, 0.5, "วินาที")}</div></div>
          <div class="omut">ตอนปลูกและรดน้ำ เซิร์ฟจะแอบวางกระถางของเกมซ้อนที่กระถางของเรา สั่งปลูกให้ฝนตก แล้วเอาออกเองตามวินาที · ทุกคนแถวนั้นเห็นฝน · ต้นอ่อนของเกมอาจโผล่แวบหนึ่ง ลองตั้ง "สูง-ต่ำ" ให้จมลง · ท่าของแบบบัวกับแบบฝนตั้งแยกกัน สลับแบบแล้วท่าเปลี่ยนตาม · แม่แบบกระถางที่ตั้งบัวเอง ใช้แบบของแม่แบบนั้น</div>` : ""}
        <h3 style="margin-top:12px">✨ เอฟเฟกต์ใส่ปุ๋ยของเกม <small>· 🧪 ทดลอง · ตอนปลูกพร้อมปุ๋ย</small></h3><div class="mflex">
          <div class="mkv w"><span class="k">ใช้</span><span class="olab"><button class="pill ${gf.on ? "on" : ""}" data-fp-gft="on:1">เปิด</button><button class="pill ${!gf.on ? "on" : ""}" data-fp-gft="on:0">ปิด</button></span></div>
          <div class="mkv w"><span class="k">ปุ๋ยของเกม</span><span class="olab"><input class="oin" data-fp-gf="id" value="${esc(gf.id)}" placeholder="MooncalfDungFertilizer"></span></div>
          <div class="mkv w"><span class="k">ขึ้นนาน</span><span class="olab"><input type="number" min="2" max="20" step="0.5" class="oin" data-fp-gf="sec" value="${esc(gf.sec)}"> วินาที</span></div></div>
        <div class="omut">ใช้ขนาดและตำแหน่งเดียวกับ "ฝนของเกม" ด้านบน (เปิดได้แม้ใช้แบบบัวรดน้ำ)</div>
        <div class="orow"><button class="obtn gold" data-fp-rainset="1">🌧️ ปรับฝนในเกม (ย่อจอ)</button><button class="obtn blue" data-fp-tryrain="1">▶ ลองฝน${gf.on ? " + ปุ๋ย" : ""}ที่กระถางใกล้ฉัน</button><span class="omut" style="margin:0">ยังไม่ต้องบันทึกก็ลองได้ · ไม่มีกระถางฟาร์มใกล้ = วางตรงหน้า 2 ม.</span></div></div>`;
    }
    if (setTab === "hv") {
      const who = h.who || "all", st = h.steal, g = h.got;
      const whoNote = { all: "ใครเดินมาก็เก็บต้นของใครก็ได้ ของเข้ากระเป๋าคนที่เก็บ", owner: "เก็บได้แค่คนปลูก · คนอื่นกดปุ่มจะขึ้นว่า \"ต้นนี้เป็นของ {ชื่อ}\" · แอดมินเก็บได้เสมอ", grace: `คนปลูกเก็บได้ก่อน ถ้าสุกเกิน ${esc(h.whoMin || 30)} นาทีแล้วยังไม่เก็บ คนอื่นเก็บได้ · แอดมินเก็บได้เสมอ` }[who];
      const fxSel = (k) => `<div class="orow" style="flex-wrap:nowrap;margin:0">${fxSetSel(`data-fp-hvfx="${k}"`, k, (h.sets || {})[k], false)}${editSet(k)}</div>`;
      body = `<div class="mg2">
        <div class="mcard"><div class="t">👤 ตั้งค่าการเก็บ</div>
          ${kv("ใครเก็บได้", `<div class="orow" style="margin:0">${[["all", "👥 ทุกคน"], ["owner", "👤 เฉพาะคนปลูก"], ["grace", "⏳ คนปลูกก่อน"]].map(([k, t]) => pill(who === k, `data-fp-hvset="who:${k}"`, t)).join("")}</div>`)}
          ${who === "grace" ? kv("คนอื่นเก็บได้เมื่อ", `<span class="olab">สุกแล้วเกิน <input type="number" min="1" max="1440" class="oin" data-fp-hv="whoMin" value="${esc(h.whoMin || 30)}"> นาที</span>`) : ""}
          <div class="omut" style="margin:0">${whoNote}</div>
          <div class="sep"><div class="st">🚨 แจ้งเตือนเมื่อถูกขโมย</div>
            ${who === "owner" ? `<div class="omut" style="margin:0">ตั้ง "เฉพาะคนปลูก" อยู่ ไม่มีใครขโมยได้ จึงไม่ต้องแจ้ง</div>` : `
            ${kv("แจ้งเจ้าของต้น", `<div class="orow" style="margin:0">${pill(st.on, `data-fp-steal="on:${st.on ? 0 : 1}"`, st.on ? "✓ เปิด" : "☐ ปิด")}</div>`)}
            ${st.on ? `${kv("บอกชื่อคนเก็บ", `<div class="orow" style="margin:0">${pill(st.name !== "hide", 'data-fp-steal="name:show"', "บอกชื่อ")}${pill(st.name === "hide", 'data-fp-steal="name:hide"', "ไม่บอก")}</div>`)}
            ${kv("ถ้าออฟไลน์อยู่", `<div class="orow" style="margin:0">${pill(st.offline, `data-fp-steal="offline:${st.offline ? 0 : 1}"`, st.offline ? "✓ แจ้งตอนเข้าเกมครั้งถัดไป" : "☐ ไม่ต้องแจ้ง")}</div>`)}
            ${kv("ข้อความ", `<input class="oin" style="flex:1;min-width:0;width:100%;text-align:left;box-sizing:border-box" maxlength="120" data-fp-stealtext="1" value="${esc(st.text || STEAL_TEXT)}">`)}
            <div class="omut" style="margin:0">ใส่ {พืช} {จุด} {คน} ได้ ระบบจะแทนด้วยชื่อพืชกับจำนวน ชื่อจุดปลูก และชื่อคนเก็บ</div>
            <div style="display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:8px;background:rgba(60,20,20,.85);border-left:3px solid var(--ce06a5a, #e06a5a)">🚨 <span>${esc(String(st.text || STEAL_TEXT).replace(/\{พืช\}/g, "แมนเดรก 2 ต้น").replace(/\{จุด\}/g, "เรือนกระจก 3").replace(/\{คน\}/g, st.name === "hide" ? "คนอื่น" : " Ron "))}</span></div>
            <div class="omut" style="margin:0">ปิดเฉพาะบางพืชได้ใน 🌿 ตั้งค่าพืช</div>` : ""}`}</div></div>
        <div class="mcard"><div class="t">🎁 แจ้งเตือนตอนเก็บ</div>
          ${kv('การ์ด "ได้รับ"', `<div class="orow" style="margin:0">${pill(g.on, `data-fp-got="on:${g.on ? 0 : 1}"`, g.on ? "✓ เปิด" : "☐ ปิด")}</div>`)}
          ${g.on ? `${kv("ขึ้นนาน", `<span class="olab"><input type="number" min="1" max="30" step="0.5" class="oin" data-fp-gotsec="1" value="${esc(g.sec)}"> วินาที</span>`)}
          <div style="display:flex;align-items:center;gap:12px;border-top:1px dashed var(--m-line2);padding-top:10px"><span style="color:var(--m-mut)">ตัวอย่าง</span><div style="display:flex;flex-direction:column;gap:4px">
            <div style="display:flex;align-items:center;gap:8px;padding:5px 12px 5px 6px;border-radius:8px;background:linear-gradient(90deg,rgba(20,40,30,.95),rgba(20,40,30,.4));border-left:3px solid var(--c7ee08a, #7ee08a)"><span style="width:26px;height:26px;border-radius:6px;background:var(--c1c3142, #1c3142);display:flex;align-items:center;justify-content:center">🌿</span>ใบแมนเดรก <b style="color:var(--m-gold)">×3</b></div>
            <div style="display:flex;align-items:center;gap:8px;padding:5px 12px 5px 6px;border-radius:8px;background:linear-gradient(90deg,rgba(20,30,40,.95),rgba(20,30,40,.4));border-left:3px solid var(--c5fd4e8, #5fd4e8)"><span style="width:26px;height:26px;border-radius:6px;background:var(--c1c3142, #1c3142);display:flex;align-items:center;justify-content:center">🌱</span>เมล็ดแมนเดรก <b style="color:var(--m-gold)">×1</b> <span style="color:var(--m-mut);font-size:11px">เมล็ดคืน</span></div></div></div>` : `<div class="omut" style="margin:0">ปิดการ์ด · ของยังเข้ากระเป๋าตามปกติ · ถ้ากระเป๋าเต็มยังขึ้นข้อความเตือนเสมอ</div>`}
          <div class="sep"><div class="st">📐 ตำแหน่งและขนาดบนจอ</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">${posCard('🎁 การ์ด "ได้รับ"', [["ตำแหน่ง", posName(g.x ?? 0.015, g.y ?? 0.5)], ["ขนาดการ์ด", `×${Number(g.s ?? 1)}`], ["ขนาดรูป", `×${Number(g.img ?? 1)}`]])}${posCard("🚨 แถบถูกขโมย", [["ตำแหน่ง", posName(st.x ?? 0.5, st.y ?? 0.06)], ["ขนาด", `×${Number(st.s ?? 1)}`]])}</div>
            <div class="orow" style="margin:0;flex-wrap:nowrap"><button class="obtn gold big" style="flex:1" data-fp-gotpos="1">👁 ตั้งค่าแจ้งเตือนตอนเก็บในเกม (ย่อหน้าต่าง)</button><button class="obtn alt" data-fp-gotreset="1" title="ซ้ายกลางจอ ×1 และแถบขโมยบนกลางจอ ×1">↺ ใช้ค่าตั้งต้น</button></div>
            <div class="omut" style="margin:0">ลากการ์ดบนจอในเกม ล้อเมาส์ = ย่อ/ขยาย · ตั้งตำแหน่งในเกมเท่านั้น ปุ่ม 💾 บันทึก ด้านล่างไม่ทับค่านี้</div></div>
          <div class="sep"><div class="st">✨ เอฟเฟกต์ตอนเก็บเสร็จ</div>
            <div class="orow" style="flex-wrap:nowrap;margin:0"><select data-fp-hv="fx" data-search="1" style="flex:1;min-width:0">${fxOpts(h.fx, "(ไม่ใช้)", ["magic"])}</select><button class="obtn blue mini" data-fp-tryfx="hv">👁</button></div>${fxPath('data-fp-hv="fx"')}
            <div class="omut" style="margin:0">ข้อความพิเศษตอนเก็บ (เช่น แมนเดรกกรีดร้อง) ตั้งแยกต่อพืชใน 🌿 ตั้งค่าพืช</div></div></div>
      </div>
      <div style="margin-top:14px;display:grid"><div class="mcard"><div class="t">🎬 ตั้งค่าแอนิเมชั่นตอนเก็บ (ค่ากลาง)</div>
        <div class="omut" style="margin:-4px 0 0">ใช้กับทุกพืช · พืชไหนอยากต่าง (เช่น แมนเดรกกรีดร้อง) ตั้งเองได้ใน 🌿 ตั้งค่าพืช › ▸ ตั้งค่าขั้นสูง</div>
        <div style="display:flex;flex-direction:column;gap:10px;max-width:620px">
          <div class="col fp-zone"><b>🧺 ชุดท่าตอนเก็บ</b>${hvOneSel(h)}<div class="muted">เลือกได้ 1 ชุด · ใช้กับทุกพืชที่เลือก ⚙️ ใช้ค่ากลาง · อยากใช้หลายอย่างพร้อมกัน ใช้ 🧩 ชุดรวม</div></div></div>
        <div class="omut" style="margin:0">🧩 ชุดรวม = รวมท่า เสียง เอฟเฟกต์ ของในมือ ของโผล่ สถานะ ไว้ชุดเดียว · ถ้าเลือก ช่องแยกด้านบนจะไม่ถูกใช้</div>
        <div class="orow" style="margin:0"><button class="obtn gold big" data-fp-hva="1">👁 ตั้งค่าแอนิเมชั่นตอนเก็บในเกม (ย่อหน้าต่าง)</button><button class="obtn blue" data-fp-hvtry="1">▶ ลองเก็บตรงหน้า (ย่อหน้าต่าง)</button></div>
        <div class="omut" style="margin:0">ถ้าเลือกชุดท่าทาง จะใช้แทน "ท่าตอนเก็บ" แบบเดิมของพืช · ✏️ = ไปแก้ชุดนั้นใน 🎬 คลังเอฟเฟกต์ · ในหน้าต่างในเกม เลือกตั้งเฉพาะพืชได้ด้วย</div></div></div>`;
    }
    if (setTab === "lbl") {
      const hs = Number(s.prompt.harvestScale ?? s.prompt.scale) || 1;
      body = `<div class="mg2">
        <div class="mcard"><div class="t">🖐️ การกดปุ่ม</div>
          <div class="mzone"><b class="g">🌱 ปลูก</b>
            ${kv("ปุ่มที่ใช้", `<span class="olab"><input class="oin" data-fp-key="plant" value="${esc(String(s.keys.plant).toUpperCase())}" style="width:60px"> กดครั้งเดียว เปิดหน้าต่างปลูก ${keyWarn(s.keys.plant)}</span>`)}
            ${kv("ข้อความบนปุ่ม", `<input class="oinL" data-fp-pr="plantText" value="${esc(s.prompt.plantText || "ปลูก")}" maxlength="30">`)}</div>
          <div class="mzone"><b>🧺 เก็บ</b>
            ${kv("ปุ่มที่ใช้", `<span class="olab"><input class="oin" data-fp-key="harvest" value="${esc(String(s.keys.harvest).toUpperCase())}" style="width:60px"> เก็บต้นที่โตเต็ม ${keyWarn(s.keys.harvest)}</span>`)}
            ${kv("วิธีกด", `<div class="orow" style="margin:0">${pill((h.mode || "hold") === "hold", 'data-fp-hvset="mode:hold"', "⏺ กดค้าง")}${pill(h.mode === "tap", 'data-fp-hvset="mode:tap"', "👆 กดทีเดียว")}</div>`)}
            ${h.mode === "tap" ? "" : kv("กดค้างนาน", `<span class="olab"><input type="number" step="0.5" min="0" class="oin" data-fp-hv="holdSec" value="${esc(h.holdSec)}" style="width:60px"> วินาที</span>`)}
            ${kv("ข้อความบนปุ่ม", `<input class="oinL" data-fp-hv="text" value="${esc(h.text)}" maxlength="40">`)}
            <div style="color:var(--m-mut);font-size:12px">{ชื่อ} = ชื่อพืช · ตั้งเป็นปุ่มเดียวกันก็ได้ · ถ้าเป็นปุ่มอื่นในเกม (เช่น T, PgUp) จะขึ้นเตือนว่าชนกัน</div></div></div>
        <div class="mcard"><div class="t">🎨 หน้าตาป้ายและปุ่ม F</div>
          ${kv("สไตล์", `<div class="orow" style="margin:0">${[["ring", "⭕ วงรอบปุ่ม"], ["bar", "▬ แถบใต้ข้อความ"]].map(([k, t]) => pill(h.style === k, `data-fp-hvset="style:${k}"`, t)).join("")}</div>`)}
          ${h.style === "ring" ? `${kv("ขนาดวง", `<span class="olab"><button class="obtn alt mini" data-fp-ringsz="-0.2">−</button><b style="min-width:40px;text-align:center">×${Number(h.ringSz || 1).toFixed(1)}</b><button class="obtn alt mini" data-fp-ringsz="0.2">+</button><span class="omut" style="margin:0">วงใหญ่ขึ้น = ห่างจากตัวอักษร F มากขึ้น ไม่บัง</span></span>`)}
          ${kv("ความหนาวง", `<div class="orow" style="margin:0">${[[1, "บาง"], [2, "กลาง"], [3, "หนา"]].map(([k, t]) => pill((Number(h.ringW) || 2) === k, `data-fp-hvset="ringW:${k}"`, t)).join("")}</div>`)}` : ""}
          ${kv("สี", `<div style="display:flex;flex-direction:column;gap:6px;flex:1"><div class="fp-hue">${HUE.map((c) => `<button class="${holdCol(h) === c ? "on" : ""}" style="background:${c}" data-fp-hex="${c}" title="${c}"></button>`).join("")}</div>
            <div class="orow" style="margin:0;align-items:center"><span class="fp-sw" style="background:${holdCol(h)}"></span><input class="oin" data-fp-hexin="1" value="${esc(holdCol(h).toUpperCase())}" style="width:84px;font-family:monospace;text-transform:uppercase"><span class="omut" style="margin:0">สีที่ใช้บ่อย</span>${HOLD_COL.map(([k, t, col]) => `<button class="fp-fav ${!h.hex && h.color === k ? "on" : ""}" style="background:${col}" data-fp-hvset="color:${k}" title="${t}"></button>`).join("")}</div></div>`)}
          ${kv("พื้นหลังปุ่ม F", `<div class="orow" style="margin:0">${[["game", "แบบในเกม"], ["gold", "กรอบทอง"], ["image", "รูปของฉัน"]].map(([k, t]) => pill(h.bg === k, `data-fp-hvset="bg:${k}"`, t)).join("")}</div>`)}
          ${h.bg === "image" ? kv("รูปพื้นหลัง", imgField("hvbg", h.bgImage)) : ""}
          ${kv("กรอบป้ายสถานะ", `<div class="orow" style="margin:0">${FRAME_TH.map(([k, t]) => pill(s.frame === k, `data-fp-setframe="${k}"`, t)).join("")}<span style="color:var(--m-mut);font-size:12px">ค่าเริ่มต้น · พืชไหนตั้งกรอบเองจะใช้ของพืชนั้น</span></div>`)}
          <div class="omut" style="margin:0">ตัวปุ่มแสดงเป็นตัวอังกฤษพิมพ์ใหญ่เสมอ (เช่น F) ไม่ว่าภาษาแป้นพิมพ์ในเครื่องจะเป็นอะไร</div></div>
        <div class="mcard"><div class="t">📏 ความสูงและขนาด <small style="font-size:11px;color:var(--m-mut);font-weight:400">ดูอย่างเดียว</small></div>
          <div class="mflex">${sumCard("🏷️ ป้ายสถานะ", [["สูงจากผิวดิน", `${esc(s.label.zCm)} ซม.`], ["ขนาด", `×${esc(s.label.scale)}`]])}${sumCard("🧺 ปุ่ม F เก็บ", [["สูงเหนือต้น", `${esc(s.prompt.harvestZ ?? 45)} ซม.`], ["ขนาด", `×${esc(hs)}`]])}${sumCard("🌱 ปุ่ม F ปลูก", [["สูงจากผิวดิน", `${esc(s.prompt.plantZ ?? 45)} ซม.`], ["ขนาด", `×${esc(s.prompt.scale ?? 1)}`]])}</div>
          ${kv("🌱 ปุ่ม F ปลูก ขนาด", `<div class="orow" style="margin:0">${SCALES.map((k) => pill(Number(s.prompt.scale) === k, `data-fp-prs="${k}"`, `×${k}`)).join("")}</div>`)}
          <button class="obtn gold big" data-fp-hpset="1">👁 ตั้งค่าป้ายและปุ่ม F ในเกม (ย่อหน้าต่าง)</button></div>
        <div class="mcard"><div class="t">👁 ตัวอย่าง <span class="orow" style="margin:0 0 0 auto">${pill(lblPv === "pl", 'data-fp-pvmode="pl"', "🌱 ตอนปลูก")}${pill(lblPv !== "pl", 'data-fp-pvmode="hv"', "🧺 ตอนเก็บ")}</span></div>
          <div class="fp-holdbox fp-scalebox" style="flex:1"><div style="display:flex;flex-direction:column;gap:14px;align-items:center;padding:16px 0">
            ${lblPv === "pl" ? `<div class="fp-hold hb-game" style="transform:scale(${Number(s.prompt.scale) || 1})"><kbd style="border-color:rgba(210,210,210,.75);color:var(--tfff, #fff)">${esc(String(s.keys.plant || "f").toUpperCase())}</kbd> ${esc(s.prompt.plantText || "ปลูก")}</div>
            <div class="omut" style="margin:0">กระถางว่าง · ยังไม่มีป้ายสถานะ</div>` : `<div class="fp-lblpv" style="transform:scale(${Number(s.label.scale) || 1})"><b>แมนเดรก</b><span>12m 30s</span></div>
            <div style="transform:scale(${hs})">${holdPreview(h)}</div>`}</div></div></div>
      </div>`;
    }
    if (setTab === "bin") body = binTab(s, f);
    if (setTab === "gen") body = `<div class="mflex" style="gap:14px;align-items:stretch">
        <div class="mcard dim" style="min-width:300px"><div class="st">📏 ระยะ</div>
          ${kv("ระยะกด F", `<span class="olab"><input type="number" step="0.5" class="oin" data-fp-s="reachM" value="${esc(s.reachM)}"> ม.</span>`, 1)}
          ${kv("เห็นป้ายสถานะในระยะ", `<span class="olab"><input type="number" class="oin" data-fp-s="labelRangeM" value="${esc(s.labelRangeM)}"> ม.</span>`, 1)}
          ${kv("👁 ตัวอย่างพืชห่างจากตัว", `<span class="olab"><input type="number" step="10" class="oin" data-fp-s="previewCm" value="${esc(s.previewCm || 120)}"> ซม.</span>`, 1)}</div>
        <div class="mcard dim" style="min-width:300px"><div class="st">🪟 หน้าต่างปลูก</div>
          ${kv("ขนาด", `<span class="olab"><input type="number" min="60" max="120" step="5" class="oin" data-fp-s="pickScale" value="${esc(s.pickScale || 100)}"> %</span>`, 1)}
          ${kv("วางไว้", `<div class="orow" style="margin:0">${pill((s.pickSide || "right") === "left", 'data-fp-pkside="left"', "⬅ ซ้ายจอ")}${pill((s.pickSide || "right") !== "left", 'data-fp-pkside="right"', "ขวาจอ ➡")}</div>`)}
          <div class="omut" style="margin:0">ปรับได้ 60–120% · 100% = สูงพอดีจอ · ผู้เล่นปรับเองไม่ได้</div></div>
        <div class="mcard dim" style="min-width:300px"><div class="st">🌱 จำนวนต้น</div>
          ${kv("ปลูกรวมทุกชนิดต่อคน", `<span class="olab"><button class="pill ${Number(s.maxPerOwner) > 0 ? "" : "on"}" data-fp-mounl="1">♾️ ไม่จำกัด</button>${Number(s.maxPerOwner) > 0 ? `<input type="number" min="1" class="oin" data-fp-s="maxPerOwner" value="${esc(s.maxPerOwner)}"> ต้น` : ""}</span>`, 1)}
          ${kv("ต้นทั้งเซิร์ฟสูงสุด", `<span class="olab"><button class="pill ${Number(s.maxTotal) > 0 ? "" : "on"}" data-fp-mtunl="1">♾️ ไม่จำกัด</button>${Number(s.maxTotal) > 0 ? `<input type="number" min="1" class="oin" data-fp-s="maxTotal" value="${esc(s.maxTotal)}"> ต้น` : ""}</span>`, 1)}
          ${kv("โตเต็มแล้วไม่มีคนเก็บ หายใน", `<span class="olab"><input type="number" class="oin" data-fp-s="ripeGoneMin" value="${esc(s.ripeGoneMin)}"> นาที</span>`, 1)}
          <div style="color:var(--m-mut);font-size:12px">ปลูกสูงสุดต่อคน ตั้งแยกทีละพืชใน 🌿 ตั้งค่าพืช</div></div>
        <div class="mcard dim" style="min-width:300px"><div class="st">👁 ดูเอฟเฟกต์ (เล่นวนจนกว่าจะกดหยุด)</div>
          <div class="orow" style="flex-wrap:nowrap;margin:0"><select id="fp-pvfx" data-search="1" style="flex:1;min-width:0">${fxOpts(fxPv.fx, "(เลือกเอฟเฟกต์)", ["water", "magic"])}</select><button class="obtn blue" data-fp-tryfx="pv">👁 ดู</button></div>
          <div class="orow" style="margin:0">${[["front", "ตรงหน้า"], ["head", "เหนือหัว"]].map(([k, t]) => pill(fxPv.where === k, `data-fp-pvwhere="${k}"`, t)).join("")}${[1, 2, 5].map((k) => pill(fxPv.scale === k, `data-fp-pvscale="${k}"`, `×${k}`)).join("")}</div>
          <div class="omut" style="margin:0">มีวงทองบอกจุดที่เอฟเฟกต์ขึ้น · ตัวที่เล็กมากลองขยาย ×5</div></div></div>`;
    const tabName = (SET_TABS.find((x) => x[0] === setTab) || SET_TABS[0])[1];
    const dirty = JSON.stringify(setDraft) !== JSON.stringify(f.settings);
    return `${tabs}${body}
      <div class="msave ${dirty ? "" : "clean"}">${dirty ? `<b>💾 มีการแก้ที่ยังไม่บันทึก</b><span class="omut" style="margin:0">ตอนนี้อยู่แท็บ ${tabName} · กดบันทึกแล้วค่าที่แก้ทุกแท็บจะบันทึกพร้อมกัน</span>` : `<b>ยังไม่มีการแก้</b>`}<span style="flex:1"></span><button class="obtn alt" data-fp-setreset="1">ยกเลิก</button><button class="obtn gold" data-fp-setsave="1">💾 บันทึก</button></div>${imgPick ? imgPicker() : ""}`;
  }


  // =====================================================================
  // ปุ่ม / ช่องกรอก
  // =====================================================================
  const shopOf = () => (F().shops || []).find((x) => x.id === shopSel) || null;
  function shopSet(seed, patch) {
    const r = shopRows(shopOf()).find((x) => x.id === seed); if (!r) return;
    shopDraft[seed] = { sell: r.sell, price: r.price, ...(shopDraft[seed] || {}), ...patch };
  }
  const tplNameNow = () => { const el = document.getElementById("fp-tplname"); return (el ? el.value : tplName).trim(); };
  function tryFx(fx, label) {
    if (!fx) { A.toast("ยังไม่ได้เลือกเอฟเฟกต์", false); return; }
    act("previewFx", { fx, where: fxPv.where, scale: fxPv.scale });
    mini({ persistent: true, title: "✨ ดูเอฟเฟกต์ (เล่นวน)", label: label || fxName(fx), info: `${fxPv.where === "head" ? "เหนือหัว" : "ตรงหน้า"} · ×${fxPv.scale} · วงทอง = จุดที่เอฟเฟกต์ขึ้น`, onStop: () => act("previewStop", {}) });
  }
  async function onClick(e, b, d) {
    if (!Object.keys(d).some((k) => k.startsWith("fp"))) return false;
    if (d.confirm && !(await A.confirm(d.confirm))) return true;
    // ---- ตั้งค่าพืช ----
    if (d.fpSzf !== undefined) { sizeFilter = d.fpSzf; A.render(); return true; }
    if (d.fpAllow) { act("typeAllow", { id: d.fpAllow, on: true }); return true; }
    if (d.fpDeny) { act("typeAllow", { id: d.fpDeny, on: false }); return true; }
    if (d.fpOpenr) { openType(d.fpOpenr); return true; }
    // ---- v2.4.0 🌿 ตั้งค่าพืช: การ์ด / ตาราง ----
    if (d.fpShmode) { shopMode = d.fpShmode; shopDraft = {}; A.render(); return true; }
    if (d.fpOnlysell) { onlySelling = !onlySelling; A.render(); return true; }
    if (d.fpMxcell) { shopSel = d.fpMxcell; shopMode = "sell"; shopDraft = {}; A.render(); return true; }
    if (d.fpTview) { tView = d.fpTview; A.render(); return true; }
    if (d.fpTick) { if (offSel.has(d.fpTick)) offSel.delete(d.fpTick); else offSel.add(d.fpTick); A.render(); return true; }
    if (d.fpTickall) {
      const left = plantRows().filter((r) => !r.on && (!sizeFilter || r.size === sizeFilter) && qFit(r.name));
      if (left.length && left.every((r) => offSel.has(r.id))) offSel.clear(); else left.forEach((r) => offSel.add(r.id));
      A.render(); return true;
    }
    if (d.fpAllowsel) { const ids = [...offSel]; offSel.clear(); ids.forEach((id, i) => setTimeout(() => act("typeAllow", { id, on: true }), i * 150)); if (ids.length) A.toast(`อนุญาตให้ปลูก ${ids.length} ชนิด`); A.render(); return true; }
    if (d.fpOncard) { tView = "table"; openRow = ""; openTypeRow(d.fpOncard); A.render(); return true; }
    if (d.fpTrow) { openTypeRow(d.fpTrow); A.render(); return true; }
    if (d.fpTlbl) { if (openRow !== d.fpTlbl) openTypeRow(d.fpTlbl); A.render(); setTimeout(() => { const b = document.getElementById("fp-lblbox"); if (b) b.scrollIntoView({ block: "center", behavior: "smooth" }); }, 60); return true; }
    if (d.fpPkside) { if (!setDraft) setDraft = clone(F().settings); setDraft.pickSide = d.fpPkside === "left" ? "left" : "right"; A.render(); return true; }
    if (d.fpMounl) { if (!setDraft) setDraft = clone(F().settings); setDraft.maxPerOwner = Number(setDraft.maxPerOwner) > 0 ? 0 : 20; A.render(); return true; }
    if (d.fpMtunl) { if (!setDraft) setDraft = clone(F().settings); setDraft.maxTotal = Number(setDraft.maxTotal) > 0 ? 0 : 300; A.render(); return true; }
    if (d.fpTrsel) { if (tSel.has(d.fpTrsel)) tSel.delete(d.fpTrsel); else tSel.add(d.fpTrsel); A.render(); return true; }
    if (d.fpTrselall) {
      const rows = plantRows().filter((r) => r.on && r.t && (!sizeFilter || r.size === sizeFilter) && qFit(r.name));
      if (rows.length && rows.every((r) => tSel.has(r.id))) tSel.clear(); else rows.forEach((r) => tSel.add(r.id));
      A.render(); return true;
    }
    if (d.fpBulkclear) { tSel.clear(); A.render(); return true; }
    if (d.fpBysize) { bySizeOn = !bySizeOn; A.render(); return true; }
    if (d.fpBsapply) {
      const v = (id) => { const el = document.getElementById(id); return el && el.value !== "" ? Number(el.value) : null; };
      const per = {}; let any = false;
      for (const z of SIZES) { per[z] = { grow: v(`fp-bs-grow-${z}`), max: v(`fp-bs-max-${z}`), gu: (document.getElementById(`fp-bs-growu-${z}`) || {}).value === "min" ? 60 : 1 }; if (per[z].grow !== null || per[z].max !== null) any = true; }
      if (!any) { A.toast("ใส่ค่าอย่างน้อย 1 ช่องก่อน", false); return true; }
      const ids = tSel.size ? [...tSel] : (F().types || []).filter((t) => t.enabled !== false).map((t) => t.id);
      let n = 0;
      for (const id of ids) {
        const dr = tDraft(id); if (!dr) continue; const c = per[dr.size]; if (!c) continue;
        if (c.grow !== null) setStageSec(dr, c.grow * c.gu);
        if (c.max !== null && dr.yields[0]) { const m = Math.max(0, Math.trunc(c.max)); dr.yields[0].max = m; dr.yields[0].min = Math.min(1, m); }
        if (c.grow !== null || c.max !== null) n++;
      }
      if (openRow) typeUnits = tUnits[openRow];
      A.toast(`ใส่ค่าให้ ${n} ชนิดแล้ว · กด 💾 บันทึกทั้งหมด`); A.render(); return true;
    }
    if (d.fpBulkapply) {
      const v = (id) => { const el = document.getElementById(id); return el && el.value !== "" ? Number(el.value) : null; };
      bkGrowU = (document.getElementById("fp-bk-growu") || {}).value === "min" ? "min" : "sec";
      const grow = v("fp-bk-grow"), ymax = v("fp-bk-ymax"), seed = v("fp-bk-seed"), max = v("fp-bk-max");
      if ([grow, ymax, seed, max].every((x) => x === null)) { A.toast("ใส่ค่าอย่างน้อย 1 ช่องก่อน", false); return true; }
      for (const id of tSel) {
        const dr = tDraft(id); if (!dr) continue;
        if (grow !== null) setStageSec(dr, grow * (bkGrowU === "min" ? 60 : 1));
        if (dr.yields[0] && ymax !== null) { const m = Math.max(0, Math.trunc(ymax)); dr.yields[0].max = m; dr.yields[0].min = Math.min(1, m); }
        if (seed !== null) dr.seedReturnPct = Math.max(0, Math.min(100, seed));
        if (max !== null) dr.maxPerPlayer = Math.max(0, Math.trunc(max));
      }
      if (openRow) typeUnits = tUnits[openRow];
      A.toast(`ใส่ค่าให้ ${tSel.size} ชนิดแล้ว · กด 💾 บันทึกทั้งหมด`); A.render(); return true;
    }
    if (d.fpTimg) { const [id, field] = d.fpTimg.split(":"); const dr = tDraft(id); if (!dr) return true; imgRow = id; typeDraft = dr; imgPick = { target: field, cat: "items" }; if (!(F().images || []).some((x) => x.cat === "items")) imgPick.cat = ""; rerender(); return true; }
    if (d.fpTreset) { tDrafts = {}; tUnits = {}; typeDraft = openRow ? tDraft(openRow) : null; typeUnits = openRow ? tUnits[openRow] : []; A.render(); return true; }
    if (d.fpTsave) {
      const ids = Object.keys(tDrafts).filter(tDirty);
      if (!ids.length) return true;
      // v3.5.3 เก็บค่าทุกแถวไว้ก่อนส่ง · เดิมอ่าน tDrafts ตอนส่งแต่ละแถว แต่พอแถวแรกบันทึกเสร็จ เซิร์ฟส่งข้อมูลกลับมาแล้วล้าง tDrafts
      //        แถวที่เหลือเลยส่งไปว่าง ("ไม่พบชนิดพืช") · ตอนนี้ล้างค่าที่แก้หลังส่งแถวสุดท้ายแล้วเท่านั้น
      const list = ids.map((id) => JSON.parse(JSON.stringify(tDrafts[id])));
      list.forEach((dr, i) => setTimeout(() => { if (i === list.length - 1) pending = "types"; act("typeSave", dr); }, i * 150));
      return true;
    }
    if (d.fpGprev) {
      const fam = famOf(d.fpGprev); const st = fam ? fam.stages.filter(Boolean) : [];
      if (!st.length) { A.toast("พืชนี้ไม่มีโมเดล", false); return true; }
      act("previewStages", { stages: [{ model: st[st.length - 1], scale: 1 }] });
      mini({ seconds: 20, title: "👁 ตอนโตเต็มที่ ตรงหน้า (ขนาดจริง)", label: fam.th, onStop: () => act("previewStop", {}), onEnd: () => act("previewStop", {}) });
      return true;
    }
    if (d.fpClose === "type") { typeDraft = null; imgPick = null; A.render(); return true; }
    // ร้านค้า
    if (d.fpShopdd) { shopDD = !shopDD; shopQ = ""; A.render(); if (shopDD) setTimeout(() => { const q = document.getElementById("fp-shopq"); if (q) q.focus(); }, 0); return true; }
    if (d.fpShopsel) { shopSel = d.fpShopsel; shopDD = false; shopQ = ""; shopDraft = {}; A.render(); return true; }
    if (d.fpSall || d.fpSnone) { for (const r of shopRows(shopOf())) shopSet(r.id, { sell: !!d.fpSall }); A.render(); return true; }
    if (d.fpSbulkset) { const v = Number(val("fp-sbulk")); if (!(v >= 0) || val("fp-sbulk") === "") { A.toast("ใส่ราคาก่อน", false); return true; } for (const r of shopRows(shopOf())) if (r.sell) shopSet(r.id, { price: Math.trunc(v) }); A.render(); return true; }
    if (d.fpSreset) { shopDraft = {}; A.render(); return true; }
    if (d.fpSsave) {
      const rows = shopRows(shopOf()).filter((r) => r.changed).map((r) => ({ itemId: r.id, price: r.sell ? Math.max(0, Math.trunc(Number(r.price) || 0)) : null }));
      if (rows.length) { act(isBuy() ? "yieldShopSave" : "seedShopSave", { shopId: shopSel, rows }); shopDraft = {}; }
      return true;
    }
    // ตารางรูป
    if (d.fpImgpick) { imgPick = { target: d.fpImgpick, cat: /^(label|hvbg)$/.test(d.fpImgpick) ? "signs" : "items" }; if (!(F().images || []).some((x) => x.cat === imgPick.cat)) imgPick.cat = ""; rerender(); return true; }
    if (d.fpImgclose) { imgPick = null; imgDone(); rerender(); return true; }
    if (d.fpImgreset && imgPick) { imgSet(imgPick.target, ""); imgPick = null; imgDone(); rerender(); return true; }
    if (d.fpImgcat !== undefined && imgPick) { imgPick.cat = d.fpImgcat; rerender(); return true; }
    if (d.fpImgset && imgPick) { imgSet(imgPick.target, d.fpImgset); imgPick = null; imgDone(); rerender(); return true; }
    if (d.fpImgclear) { imgSet(d.fpImgclear, ""); rerender(); return true; }
    if (d.fpRescan) { A.act("bag.imagesRescan", {}); return true; }
    // หน้าต่างตั้งค่าพืช
    if (d.fpUnlim !== undefined && typeDraft) { typeDraft.maxPerPlayer = d.fpUnlim === "1" ? 0 : (Number(typeDraft.maxPerPlayer) || 1); rerender(); return true; }
    if (d.fpCopyfrom && typeDraft && copySrc) {
      const src = (F().types || []).find((t) => t.id === copySrc); if (!src) return true;
      const cp = JSON.parse(JSON.stringify(src));
      for (const k of ["stages", "yields", "seedReturnPct", "maxPerPlayer", "fxSets", "plantSets", "label", "fxDef", "evOff", "hvMsg", "hvAnim", "noSteal", "noRune", "night", "water", "harvestClip", "yieldImage", "pickImage"]) if (cp[k] !== undefined) typeDraft[k] = cp[k];
      typeUnits.splice(0, typeUnits.length, ...typeDraft.stages.map((s) => unitOf(s.sec))); A.toast(`คัดลอกจาก ${src.name} แล้ว · กด 💾 บันทึกเพื่อใช้`); rerender(); return true;
    }
    if (d.fpSeeddef && typeDraft) { typeDraft.seed = defSeed(typeDraft); rerender(); return true; }
    if (d.fpSize && typeDraft) { typeDraft.size = d.fpSize; rerender(); return true; }
    if (d.fpFrame !== undefined && typeDraft) { typeDraft.label = { ...(typeDraft.label || {}), frame: d.fpFrame }; rerender(); return true; }
    if (d.fpStadd && typeDraft) { const last = typeDraft.stages[typeDraft.stages.length - 1]; typeDraft.stages.splice(typeDraft.stages.length - 1, 0, { model: last.model, scale: last.scale, sec: 300 }); typeUnits.splice(typeDraft.stages.length - 2, 0, "min"); rerender(); return true; }
    if (d.fpStdel !== undefined && typeDraft) { const i = Number(d.fpStdel); typeDraft.stages.splice(i, 1); typeUnits.splice(i, 1); typeDraft.stages[typeDraft.stages.length - 1].sec = 0; rerender(); return true; }
    if (d.fpYadd && typeDraft) { if (typeDraft.yields.length >= 8) return true; typeDraft.yields.push({ itemId: (items()[0] || {}).id || "", min: 1, max: 1, pct: 100 }); rerender(); return true; }
    if (d.fpHvcat !== undefined) { hvCat = d.fpHvcat; rerender(); return true; }
    if (d.fpPscat !== undefined) { psCat = d.fpPscat; rerender(); return true; }
    if (d.fpFxcat !== undefined) { fxCat = d.fpFxcat; rerender(); return true; }
    if (d.fpIcat !== undefined && d.fpIcatv !== undefined) { iCat[d.fpIcat] = d.fpIcatv; rerender(); return true; }
    if (d.fpYdel !== undefined && typeDraft) { typeDraft.yields.splice(Number(d.fpYdel), 1); rerender(); return true; }
    if (d.fpPrevgrow && typeDraft) {   // v2.8.0 ย่อหน้าต่าง แล้วโชว์ทีละขั้น ขั้นละ 2 วินาที
      if (!typeDraft.stages.some((x) => x.model)) { A.toast("ยังไม่ได้เลือกโมเดล", false); return true; }
      act("previewGrow", { stages: typeDraft.stages.map((x) => ({ model: x.model, scale: x.scale })), stepSec: 2 });
      mini({ seconds: 30, title: "▶ ดูการเติบโต ตรงหน้า (ขั้นละ 2 วิ)", label: typeDraft.name, onStop: () => act("previewStop", {}), onEnd: () => act("previewStop", {}) });
      return true;
    }
    if ((d.fpPrevst || d.fpPrev1 !== undefined) && typeDraft) {
      const n = typeDraft.stages.length, i = d.fpPrev1 !== undefined ? Number(d.fpPrev1) : n - 1;
      let model = ""; for (let j = i; j >= 0 && !model; j--) model = typeDraft.stages[j].model || "";
      if (!model) { A.toast("ขั้นนี้ยังไม่ได้เลือกโมเดล", false); return true; }
      act("previewStages", { stages: [{ model, scale: typeDraft.stages[i].scale }] });
      mini({ seconds: 20, title: i === n - 1 ? "👁 ตอนโตเต็มที่ ตรงหน้า (ขนาดจริง)" : `👁 ขั้น ${i + 1} ตรงหน้า (ขนาดจริง)`, label: typeDraft.name, onStop: () => act("previewStop", {}), onEnd: () => act("previewStop", {}) });
      return true;
    }
    if (d.fpSavetype && typeDraft) { pending = "type"; act("typeSave", typeDraft); return true; }
    if (d.fpTryclip) {
      let clip = "", label = "ท่า", sec = 5;
      if (d.fpTryclip === "harvestClip" && typeDraft) { clip = typeDraft.harvestClip; label = "ท่าตอนเก็บ"; }
      else if (d.fpTryclip === "can" && setDraft) { clip = setDraft.can.clip; label = "ท่าตอนปลูก"; sec = Math.ceil(setDraft.can.clipSec || 3); }
      if (!clip) { A.toast("ยังไม่ได้เลือกท่า", false); return true; }
      act("previewClip", { clip, seconds: sec });
      mini({ seconds: sec, label, onStop: () => act("previewStop", {}) });
      return true;
    }
    // ---- จุดปลูก ----
    if (d.fpPt) { selectPoint(d.fpPt); tplName = ""; A.render(); return true; }
    if (d.fpPicklist) { propPick = { ids: new Set(), all: false }; propQ = ""; A.render(); return true; }
    if (d.fpPropmake && propPick) { act("pointFromProps", { ids: [...propPick.ids] }); propPick = null; return true; }
    if (d.fpClose === "props") { propPick = null; A.render(); return true; }
    if (d.fpPtedit) {   // v2.3.1 แก้จุดปลูกในเกม: วาร์ปไปที่จุด · บันทึกแค่จุดนี้
      const pt = F().points.find((x) => x.id === d.fpPtedit); if (!pt) return true;
      act("buildStart", { kind: "setup", id: pt.id, step: 2, edit: true });
      mini({ persistent: true, title: "✏️ แก้จุดปลูก", label: pt.name,
        lines: [["🚚 ย้าย/หมุน", "ลากลูกศรย้ายกระถาง/แปลง"], ["ขั้น 2", "ช่องปลูก + เปิด/ปิดขนาดต้น"], ["ขั้น 3", "ลากพืช"], ["Enter", "บันทึกแค่จุดนี้"], ["Backspace", "ยกเลิก"]],
        info: "แม่แบบไม่เปลี่ยน · จุดอื่นที่ใช้แม่แบบเดียวกันไม่เปลี่ยน", onStop: () => act("buildStop", {}) });
      return true;
    }
    if (d.fpSetup) {
      const step = Number(d.fpSetup), pt = d.id ? F().points.find((x) => x.id === d.id) : null;
      if (typeof A.miniPlay !== "function") { A.toast("หน้าฟาร์มยังโหลดไม่ครบ ลองเปิดเมนูใหม่", false); return true; }
      act("buildStart", { kind: "setup", id: pt ? pt.id : "", step });
      A.miniPlay({ persistent: true, title: ["", "🪴 เลือกกระถาง", "🪴 ช่องปลูก", "🌿 ลากพืช"][step] || "🪴 กำหนดจุดปลูก", label: pt ? pt.name : "เดินไปใกล้โต๊ะ/กระถาง แล้วกด F",
        lines: [["Tab", "สลับ 🚶 เดิน / 🖱️ คลิก-ลาก"], ["คลิกขวาค้าง", "หมุนกล้อง (โหมดคลิก)"], ["Enter / Home", "เสร็จ"], ["Backspace", "ยกเลิก"]], info: "ทำในเกม แล้วกด Enter เมื่อเสร็จ", onStop: () => act("buildStop", {}) });
      return true;
    }
    if (d.fpPotmove && ptSel) {
      const pt = F().points.find((x) => x.id === ptSel);
      startBuild("pot", { id: ptSel }, "🚚 ลากย้ายกระถาง", pt ? pt.name : "", [["คลิกซ้ายลาก", "ลูกศร = ขยับ · วงทอง = หมุน"], ["คลิกขวาค้าง", "หมุนกล้อง"], ["Enter", "เสร็จ"], ["Backspace", "ยกเลิก"]]);
      return true;
    }
    // v2.3.0 แม่แบบ / จุดปลูก
    if (d.fpTsel) { tplSel = d.fpTsel; A.render(); return true; }
    if (d.fpTplnew) { newTpl = { name: "", model: "", noProp: d.fpTplnew === "nopot" || !F().propsOn }; newQ = ""; A.render(); return true; }
    if (d.fpTplf) { tplF = d.fpTplf === "all" ? "" : d.fpTplf; A.render(); return true; }
    if (d.fpTplcopy) { act("templateCopy", { id: d.fpTplcopy }); return true; }
    if (d.fpTplto) { applyPick = { tplId: d.fpTplto, ids: new Set(), q: "" }; A.render(); return true; }
    if (d.fpApplyclose) { applyPick = null; A.render(); return true; }
    if (d.fpApplytick && applyPick) { const s2 = applyPick.ids; if (s2.has(d.fpApplytick)) s2.delete(d.fpApplytick); else s2.add(d.fpApplytick); A.render(); return true; }
    if (d.fpApplygo && applyPick && applyPick.ids.size) {
      const tp = (F().templates || []).find((x) => x.id === applyPick.tplId);
      if (await A.confirm(`ใช้แม่แบบ "${tp ? tp.name : ""}" กับ ${applyPick.ids.size} จุด? ช่องปลูกและค่าปรับพืชของจุดเหล่านั้นจะเปลี่ยนตามแม่แบบ`)) { act("templateApply", { tplId: applyPick.tplId, ids: [...applyPick.ids] }); applyPick = null; A.render(); }
      return true;
    }
    if (d.fpNoprop && newTpl) { newTpl.name = val("fp-newtplname"); newTpl.noProp = d.fpNoprop === "1"; A.render(); return true; }
    if (d.fpTplnewclose) { newTpl = null; A.render(); return true; }
    if (d.fpNewmodel && newTpl) {
      newTpl.name = val("fp-newtplname"); newTpl.model = d.fpNewmodel;
      const pth = document.getElementById("fp-newtplpath"); if (pth) pth.value = d.fpNewmodel;
      document.querySelectorAll("[data-fp-newmodel]").forEach((r) => r.classList.toggle("on", r.dataset.fpNewmodel === d.fpNewmodel));
      return true;
    }
    if (d.fpTplnewgo && newTpl) {
      const noProp = !!newTpl.noProp, name = val("fp-newtplname").trim();
      const model = noProp ? "" : (val("fp-newtplpath") || newTpl.model || "").trim();
      if (!noProp && !/^\/Game\//.test(model)) { A.toast("เลือกโมเดลกระถางก่อน", false); return true; }
      newTpl = null; A.render();
      act("templateNew", { model, name, noProp });
      mini({ persistent: true, title: noProp ? "➕ วางช่องปลูกสำหรับแม่แบบใหม่" : "➕ วางกระถางสำหรับแม่แบบใหม่", label: name || (noProp ? "ไม่มีพร็อพ" : shortName(model)), lines: [["มองที่พื้น", "กระถางตามจุดที่มอง"], ["Q / E", "หมุน (Shift = ช้า)"], ["G", "วางลงพื้น"], ["Backspace", "ยกเลิก"]], info: "วางแล้วตั้งช่องปลูก › ลากพืช › Enter บันทึก", onStop: () => act("buildStop", {}) });
      return true;
    }
    if (d.fpTplpv) {
      const t = (F().templates || []).find((x) => x.id === d.fpTplpv);
      act("templatePreview", { tplId: d.fpTplpv });
      mini({ seconds: 120, title: "👁 ดูแม่แบบตรงหน้า", label: t ? t.name : "", info: "กระถาง + ต้นตัวอย่างโตเต็มที่ทุกช่อง", onStop: () => act("previewStop", {}), onEnd: () => act("previewStop", {}) });
      return true;
    }
    if (d.fpMovehere) { act("pointMoveHere", { id: d.fpMovehere }); ptSel = d.fpMovehere; return true; }
    // แม่แบบ
    if (d.fpTplopen) { tplOpen = true; A.render(); return true; }
    if (d.fpTplclose) { tplOpen = false; A.render(); return true; }
    if (d.fpTplsave && ptSel) { act("templateSave", { id: ptSel, name: tplNameNow() }); tplName = ""; return true; }
    if (d.fpTplupd && ptSel) { act("templateSave", { id: ptSel, name: tplNameNow(), tplId: d.fpTplupd }); tplName = ""; return true; }
    if (d.fpTplapply && ptSel) { if (await A.confirm("ใช้แม่แบบนี้กับกระถางที่เลือก? (ช่องปลูกและค่าปรับพืชจะเปลี่ยนตามแม่แบบ)")) { act("templateApply", { tplId: d.fpTplapply, id: ptSel }); } return true; }
    if (d.fpTpldel) { if (await A.confirm("ลบแม่แบบนี้? (กระถางที่วางไปแล้วยังอยู่)")) act("templateDelete", { id: d.fpTpldel }); return true; }
    if (d.fpTplmulti) {   // v3.3.0 🔁 วางหลายจุด: เมนูปิด วางต่อกันไปเรื่อยๆ · Home = จบ
      const t = (F().templates || []).find((x) => x.id === d.fpTplmulti);
      tplOpen = false;
      act("templateMulti", { tplId: d.fpTplmulti });
      mini({ persistent: true, title: "🔁 วางหลายจุด", label: t ? t.name : "", lines: [["Z / C", "เปลี่ยนแม่แบบ"], ["Q / E", "หมุน"], ["G", "วาง"], ["Enter", "บันทึกแล้วเล็งจุดต่อไป"], ["X", "ข้ามขั้นลากปรับ"], ["Backspace", "จบ (ตอนเล็ง)"]], info: "จุดที่วางจะขึ้นใน 🪴 จุดปลูก", onStop: () => act("buildStop", {}) });
      return true;
    }
    if (d.fpTplplace) {
      const t = (F().templates || []).find((x) => x.id === d.fpTplplace);
      tplOpen = false;
      act("templatePlace", { tplId: d.fpTplplace });
      mini({ persistent: true, title: "📍 วางกระถางจากแม่แบบ", label: t ? t.name : "", lines: [["มองที่พื้น", "กระถางตามจุดที่มอง"], ["Q / E", "หมุน (Shift = ช้า)"], ["G", "วางลงพื้น แล้วลากปรับละเอียด"], ["Enter", "เสร็จ"], ["Backspace", "ยกเลิก"]], info: "กระถางที่วางจะขึ้นใน 🪴 จุดปลูก", onStop: () => act("buildStop", {}) });
      return true;
    }
    // v2.4.0 🪴 จุดปลูก
    if (d.fpPtf) { ptF = d.fpPtf === "all" ? "" : d.fpPtf; A.render(); return true; }
    if (d.fpPtick) { if (ptPick.has(d.fpPtick)) ptPick.delete(d.fpPtick); else ptPick.add(d.fpPtick); A.render(); return true; }
    if (d.fpPtickall) {
      const vis = [...document.querySelectorAll("[data-fp-ptick]")].map((x) => x.dataset.fpPtick);
      if (vis.length && vis.every((id) => ptPick.has(id))) vis.forEach((id) => ptPick.delete(id)); else vis.forEach((id) => ptPick.add(id));
      A.render(); return true;
    }
    if (d.fpPtmenu) { ptMenu = ptMenu === d.fpPtmenu ? "" : d.fpPtmenu; A.render(); return true; }
    if (d.fpPtpause) { const pt = F().points.find((x) => x.id === d.fpPtpause); ptMenu = ""; if (pt) act("pointsSet", { ids: [pt.id], paused: !pt.paused }); return true; }
    if (d.fpPtfix) { fixId = d.fpPtfix; A.render(); return true; }
    if (d.fpFixclose) { fixId = ""; A.render(); return true; }
    if (d.fpFixgo && fixId) { act("pointRepair", { id: fixId, mode: d.fpFixgo }); fixId = ""; A.render(); return true; }
    if (d.fpPtplants) { plPt = d.fpPtplants; plOwner = ""; plF.clear(); A.setSub(TAB, "plants"); return true; }
    if (d.fpPtbulk) {
      const ids = [...ptPick], k = d.fpPtbulk;
      if (k === "clear") { ptPick.clear(); A.render(); return true; }
      if (!ids.length) return true;
      if (k === "pause" || k === "resume") act("pointsSet", { ids, paused: k === "pause" });
      if (k === "area") { const el = document.getElementById("fp-ptarea-in"); act("pointsSet", { ids, area: el ? el.value : "" }); }
      if (k === "tpl") { const el = document.getElementById("fp-pttpl"); if (el && el.value && await A.confirm(`ใช้แม่แบบนี้กับ ${ids.length} จุด? ช่องปลูกและค่าปรับพืชจะเปลี่ยนตามแม่แบบ`)) act("templateApply", { tplId: el.value, ids }); }
      if (k === "del") { if (await A.confirm(`ลบจุดปลูก ${ids.length} จุด? ต้นที่ปลูกอยู่ในจุดเหล่านี้จะหายไปด้วย (พร็อพยังอยู่)`)) { act("pointDelete", { ids }); ptPick.clear(); } }
      return true;
    }
    // v2.4.0 🌱 ต้นที่ปลูกอยู่
    if (d.fpPlf) { if (d.fpPlf === "all") plF.clear(); else if (plF.has(d.fpPlf)) plF.delete(d.fpPlf); else plF.add(d.fpPlf); A.render(); return true; }
    if (d.fpPlowner !== undefined) { plOwner = d.fpPlowner; A.render(); return true; }
    if (d.fpPlpt !== undefined) { plPt = d.fpPlpt; A.render(); return true; }
    if (d.fpPltick) { if (plPick.has(d.fpPltick)) plPick.delete(d.fpPltick); else plPick.add(d.fpPltick); A.render(); return true; }
    if (d.fpPltickall) {
      const vis = [...document.querySelectorAll("[data-fp-pltick]")].map((x) => x.dataset.fpPltick);
      if (vis.length && vis.every((id) => plPick.has(id))) vis.forEach((id) => plPick.delete(id)); else vis.forEach((id) => plPick.add(id));
      A.render(); return true;
    }
    if (d.fpPldel) {
      const ids = [...plPick];
      if (d.fpPldel === "clear") { plPick.clear(); A.render(); return true; }
      const refund = d.fpPldel === "refund";
      if (ids.length && await A.confirm(`ลบต้นไม้ ${ids.length} ต้น?${refund ? " คืนเมล็ดให้คนปลูกต้นละ 1 เมล็ด (คนที่ไม่ได้ออนไลน์จะได้ตอนเข้าเกม)" : " ไม่คืนเมล็ด"}`)) { act("plantRemove", { ids, refund }); plPick.clear(); }
      return true;
    }
    if (d.fpGoto) { const [x, y, z] = d.fpGoto.split("|").map(Number); act("goTo", { x, y, z }); return true; }
    // ---- ต้นที่ปลูกอยู่ ----
    if (d.fpPf !== undefined) { plantFilter = d.fpPf; A.render(); return true; }
    // ---- ตั้งค่าฟาร์ม ----
    if (d.fpHvset && setDraft) { const [k, v] = d.fpHvset.split(":"); setDraft.harvest[k] = k === "ringW" ? Number(v) : v; if (k === "color") setDraft.harvest.hex = ""; A.render(); return true; }
    if (d.fpRingsz && setDraft) { const h = setDraft.harvest; h.ringSz = Math.max(0.6, Math.min(2, Math.round(((Number(h.ringSz) || 1) + Number(d.fpRingsz)) * 10) / 10)); A.render(); return true; }
    if (d.fpHex !== undefined && setDraft) { setDraft.harvest.hex = d.fpHex; A.render(); return true; }
    if (d.fpPvmode) { lblPv = d.fpPvmode; A.render(); return true; }
    // v2.3.4 แท็บย่อย · ปุ๋ยไม่จำกัด + ความสามารถ · แจ้งถูกขโมย · การ์ดได้รับ
    if (d.fpSettab) {
      if (d.fpSettab === setTab) return true;
      const dirty = setDraft && JSON.stringify(setDraft) !== JSON.stringify(F().settings);
      if (dirty) {
        const go = d.fpSettab;
        if (await A.confirm("แท็บนี้มีการแก้ที่ยังไม่บันทึก · กด ตกลง = บันทึกก่อนแล้วไปแท็บใหม่ · กด ยกเลิก = ทิ้งการแก้")) { reloadSet = true; act("settingsSave", setDraft); }
        else setDraft = null;
        setTab = go; A.render(); return true;
      }
      setTab = d.fpSettab; A.render(); return true;
    }
    if (d.fpEvmode && typeDraft) {   // v2.8.0 ไม่มีเหตุการณ์ = ย่อ ไม่ใช้ข้อความ/ท่า แต่จำไว้
      if (d.fpEvmode === "off") { evMine.delete(typeDraft.id); typeDraft.evOff = true; } else { evMine.add(typeDraft.id); typeDraft.evOff = false; }   // ไม่ลบข้อความ/ท่า · กด "มีเหตุการณ์" อีกครั้งได้ค่าเดิม
      rerender(); return true;
    }
    if (d.fpFxmode && typeDraft) {   // v2.8.0 ใช้ค่ากลาง = ล้างค่าเฉพาะพืชนี้ทั้งหมด
      if (d.fpFxmode === "def") { fxMine.delete(typeDraft.id); typeDraft.fxDef = true; }   // ไม่ลบค่าเฉพาะ · กลับมากด ✏️ ค่าเดิมยังอยู่
      else { fxMine.add(typeDraft.id); typeDraft.fxDef = false; }
      rerender(); return true;
    }
    if (d.fpNorune !== undefined && typeDraft) { typeDraft.noRune = d.fpNorune === "1"; rerender(); return true; }   // v3.15.0 ✍️
    if (d.fpNight !== undefined && typeDraft) { typeDraft.night = d.fpNight === "1"; rerender(); return true; }
    if (d.fpWater !== undefined && typeDraft) { typeDraft.water = { every: 5, win: 3, ...(typeDraft.water || {}), on: d.fpWater === "1" }; rerender(); return true; }   // v3.11.0
    if (d.fpNosteal !== undefined && typeDraft) { typeDraft.noSteal = d.fpNosteal === "1"; A.render(); return true; }
    if (d.fpSteal && setDraft) { const [k, v] = d.fpSteal.split(":"); setDraft.harvest.steal = { ...(setDraft.harvest.steal || {}), [k]: k === "name" ? v : v === "1" }; A.render(); return true; }
    if (d.fpGot && setDraft) { const [k, v] = d.fpGot.split(":"); setDraft.harvest.got = { ...(setDraft.harvest.got || {}), [k]: v === "1" }; A.render(); return true; }
    // v3.8.0 🪣 ถังหมักปุ๋ย
    if (d.fpBinadd) { act("binPlace", {}); return true; }
    if (d.fpBinhere) { act("binSave", { id: d.fpBinhere, here: true }); return true; }
    if (d.fpBinnone) { const [id, v] = d.fpBinnone.split(":"); act("binSave", { id, model: v === "1" ? "none" : "" }); return true; }   // v3.17.0 📍 ถังแบบจุด
    if (d.fpBinping) { act("binPing", { id: d.fpBinping }); return true; }
    if (d.fpCpnone !== undefined && setDraft) { setDraft.compost = { text: "หมักปุ๋ย", perPlayer: 1, recipes: [], ...(setDraft.compost || {}) }; setDraft.compost.model = d.fpCpnone === "1" ? "none" : ""; A.render(); return true; }
    if (d.fpBinclear) { const b = (F().bins || []).find((x) => x.id === d.fpBinclear); if (await A.confirm(`ล้างของใน ${(b && b.name) || "ถังนี้"}? ของที่ใส่ไปจะหายและไม่ได้ปุ๋ย`)) act("binClear", { id: d.fpBinclear }); return true; }
    if (d.fpBindel) { const b = (F().bins || []).find((x) => x.id === d.fpBindel); if (await A.confirm(`ลบ ${(b && b.name) || "ถังนี้"}?${b && b.job ? " ของที่หมักอยู่ในถังจะหายด้วย" : ""}`)) act("binDelete", { id: d.fpBindel }); return true; }
    if (setDraft && (d.fpCpradd || d.fpCprdel !== undefined || d.fpCpiadd !== undefined || d.fpCpidel)) {
      const cp = (setDraft.compost = { text: "หมักปุ๋ย", perPlayer: 1, recipes: [], ...(setDraft.compost || {}) }), rs = cp.recipes;
      if (d.fpCpradd) rs.push({ id: `r${Date.now().toString(36)}`, label: "", ings: [{ itemId: "", n: 1 }], min: 30, out: "", n: 1 });
      else if (d.fpCprdel !== undefined) { const r = rs[Number(d.fpCprdel)]; if (!(await A.confirm(`ลบสูตร "${(r && r.label) || Number(d.fpCprdel) + 1}"? (ถังที่หมักสูตรนี้อยู่ยังเก็บได้ตามเดิม)`))) return true; rs.splice(Number(d.fpCprdel), 1); }
      else if (d.fpCpiadd !== undefined) { const r = rs[Number(d.fpCpiadd)]; if (r && r.ings.length < 4) r.ings.push({ itemId: "", n: 1 }); }
      else if (d.fpCpidel) { const [ri, gi] = d.fpCpidel.split(":").map(Number); const r = rs[ri]; if (r) r.ings.splice(gi, 1); }
      A.render(); return true;
    }
    if (setDraft && (d.fpFadd || d.fpFdel !== undefined || d.fpFup !== undefined || d.fpFdown !== undefined || d.fpFopen !== undefined || d.fpFaadd !== undefined || d.fpFadel)) {
      const fs = setDraft.ferts;
      if (d.fpFadd) { fs.push({ itemId: "", label: `ปุ๋ยใหม่ ${fs.length + 1}`, image: "", ab: { yield: 1.2 }, mult: 1.2 }); fertOpen = fs.length - 1; }
      else if (d.fpFdel !== undefined) {
        const i = Number(d.fpFdel), x = fs[i];
        if (!(await A.confirm(`ลบปุ๋ย "${(x && x.label) || "นี้"}"? (ไอเท็มในกระเป๋ายังอยู่ · ต้นที่ใส่ปุ๋ยนี้ไปแล้วยังได้ผลตามเดิม · กดบันทึกจึงมีผล)`))) return true;
        fs.splice(i, 1); fertOpen = -1;
      }
      else if (d.fpFup !== undefined) { const i = Number(d.fpFup); if (i > 0) { [fs[i - 1], fs[i]] = [fs[i], fs[i - 1]]; if (fertOpen === i) fertOpen = i - 1; else if (fertOpen === i - 1) fertOpen = i; } }
      else if (d.fpFdown !== undefined) { const i = Number(d.fpFdown); if (i < fs.length - 1) { [fs[i + 1], fs[i]] = [fs[i], fs[i + 1]]; if (fertOpen === i) fertOpen = i + 1; else if (fertOpen === i + 1) fertOpen = i; } }
      else if (d.fpFopen !== undefined) { const i = Number(d.fpFopen); fertOpen = fertOpen === i ? -1 : i; }
      else if (d.fpFaadd !== undefined) { const x = fs[Number(d.fpFaadd)]; x.ab = x.ab || {}; const k = [...Object.keys(FAB), ...Object.keys(FAB_FX)].find((kk) => !(kk in x.ab)); if (k) x.ab[k] = FAB[k] ? FAB[k][2] : ""; }
      else if (d.fpFadel) { const [i, k] = d.fpFadel.split(":"); delete fs[Number(i)].ab[k]; }
      A.render(); return true;
    }
    if (d.fpSetframe && setDraft) { setDraft.frame = d.fpSetframe; A.render(); return true; }
    if (d.fpRst && setDraft) { const [k, v] = d.fpRst.split(":"); if (k === "style") setDraft.can = { ...setDraft.can, style: v }; else setDraft.can = { ...setDraft.can, rain: { ...(setDraft.can.rain || {}), [k]: v } }; A.render(); return true; }   // v3.13.0
    if (d.fpGft && setDraft) { const [k, v] = d.fpGft.split(":"); setDraft.gfert = { ...(setDraft.gfert || {}), [k]: v === "1" }; A.render(); return true; }   // v3.13.0
    if (d.fpTryrain && setDraft) { tryRain({ ...setDraft.can, style: "rain" }, setDraft.gfert && setDraft.gfert.on ? setDraft.gfert : null, "🌧️ ลองฝนของเกม"); return true; }   // v3.13.0 · v3.13.1 ย่อจอ
    if (d.fpAqw && setDraft) { setDraft.aqua = { ...(setDraft.aqua || {}), who: d.fpAqw === "all" ? "all" : "owner" }; A.render(); return true; }   // v3.15.0 ใครรดน้ำได้
    if (d.fpRut && setDraft) { const [k, v] = d.fpRut.split(":"); setDraft.rune = { ...(setDraft.rune || {}), [k]: v === "1" }; A.render(); return true; }   // v3.15.0 ✍️
    if (d.fpRutol && setDraft) { setDraft.rune = { ...(setDraft.rune || {}), tol: Number(d.fpRutol) }; A.render(); return true; }
    if (d.fpRupat && setDraft) {
      const all = RUNE_PATS.map((x) => x[0]), cur = Array.isArray((setDraft.rune || {}).pats) ? setDraft.rune.pats : all;
      const next = cur.includes(d.fpRupat) ? cur.filter((x) => x !== d.fpRupat) : [...cur, d.fpRupat];
      setDraft.rune = { ...(setDraft.rune || {}), pats: next.length ? next : cur }; A.render(); return true;
    }
    if (d.fpGnt && setDraft) { const [k, v] = d.fpGnt.split(":"); setDraft.gnome = { ...(setDraft.gnome || {}), [k]: k === "on" ? v === "1" : v }; A.render(); return true; }   // v3.15.0 🐾
    if (d.fpAqt && setDraft) { const [k, v] = d.fpAqt.split(":"); setDraft.aqua = { ...(setDraft.aqua || {}), [k]: v === "1" }; A.render(); return true; }   // v3.11.0
    if (d.fpLbls && setDraft) { setDraft.label.scale = Number(d.fpLbls); A.render(); return true; }
    if (d.fpPrs && setDraft) { setDraft.prompt.scale = Number(d.fpPrs); A.render(); return true; }
    if (d.fpHps && setDraft) { setDraft.prompt.harvestScale = Number(d.fpHps); A.render(); return true; }
    if (d.fpHpset && setDraft) {
      startBuild("hp", { cfg: { harvestZ: Number(setDraft.prompt.harvestZ ?? 45), harvestScale: Number(setDraft.prompt.harvestScale ?? setDraft.prompt.scale ?? 1), labelZ: Number(setDraft.label.zCm) || 0, labelScale: Number(setDraft.label.scale) || 1, plantZ: Number(setDraft.prompt.plantZ ?? 45), plantScale: Number(setDraft.prompt.scale ?? 1) } }, "🏷️ ปรับป้ายและปุ่ม F ในเกม", "ลากขึ้นลงบนจอ = ความสูง · ล้อเมาส์ = ขนาด · Enter บันทึก · Backspace ยกเลิก");
      return true;
    }
    if (d.fpPtcan) { startBuild("can", { pointId: d.fpPtcan }, "🫖 บัวที่กระถางนี้", "ลากลูกศร · ◀ ▶ เปลี่ยนน้ำ · Enter บันทึก (เป็นบัวของแม่แบบ)"); return true; }   // v2.7.9
    if (d.fpMprev) { act("previewStages", { stages: [{ model: d.fpMprev, scale: 1 }] }); mini({ seconds: 20, title: "👁 โมเดลตรงหน้า (ขนาดจริง)", label: shortName(d.fpMprev), onStop: () => act("previewStop", {}), onEnd: () => act("previewStop", {}) }); return true; }
    if (d.fpMpick !== undefined) { mPick = Number(d.fpMpick); mQ = ""; A.render(); return true; }   // v2.8.0
    if (d.fpMclose) { mPick = -1; A.render(); return true; }
    if (d.fpMset !== undefined && typeDraft && typeDraft.stages[mPick]) { typeDraft.stages[mPick].model = d.fpMset; mPick = -1; A.render(); return true; }
    if (d.fpTplrain) { const rain = tplRain && tplRain.id === d.fpTplrain ? tplRain.rain : undefined; startBuild("rain", { tplId: d.fpTplrain, ...(rain ? { rain } : {}) }, "🌧️ ฝนเฉพาะแม่แบบ", "ลากลูกศร · ◀ ▶ ขนาด · Enter บันทึก", ["ลากลูกศร = ขยับจุดที่ฝนตก", "ปล่อยเมาส์ = ฝนตกใหม่", "คลิกขวาค้าง = หมุนกล้อง", "Enter บันทึก · Esc ยกเลิก"]); return true; }   // v3.14.0
    if (d.fpRainset && setDraft) { startBuild("rain", { rain: setDraft.can.rain || {} }, "🌧️ ตั้งฝนของเกม", "ลากลูกศร · ◀ ▶ ขนาด · Enter บันทึก", ["ลากลูกศร = ขยับจุดที่ฝนตก", "ปล่อยเมาส์ = ฝนตกใหม่", "คลิกขวาค้าง = หมุนกล้อง", "Enter บันทึก · Esc ยกเลิก"]); return true; }
    if (d.fpTrst && tplRain) { const [k, v] = d.fpTrst.split(":"); if (k === "style") tplRain.style = v; else tplRain.rain = { ...tplRain.rain, [k]: v }; tplRain.dirty = true; A.render(); return true; }   // v3.13.1
    if (d.fpTrtry && tplRain) { const tp = (F().templates || []).find((x) => x.id === d.fpTrtry); const can = { ...tplRainCan(tp), style: "rain", rain: { ...tplRain.rain } }; tryRain(can, null, "🌧️ ลองฝน · แม่แบบ"); return true; }
    if (d.fpTrsave && tplRain) { act("templateRain", { id: d.fpTrsave, style: tplRain.style, rain: tplRain.rain }); tplRain.dirty = false; return true; }
    if (d.fpTplcan) { startBuild("can", { tplId: d.fpTplcan }, "🫖 บัวเฉพาะแม่แบบ", "ลากลูกศร · ◀ ▶ เปลี่ยนน้ำ · Enter บันทึก"); return true; }
    if (d.fpTplcanreset) { if (await A.confirm("กลับไปใช้บัวค่ารวม?")) act("templateCanReset", { id: d.fpTplcanreset }); return true; }
    if (d.fpCanset && setDraft) {
      startBuild("can", { can: setDraft.can }, "🫖 ตั้งบัวรดน้ำในเกม", "ลากลูกศร · ◀ ▶ เปลี่ยนน้ำ · Enter บันทึก");
      return true;
    }
    if (d.fpTpledit) {
      const t = (F().templates || []).find((x) => x.id === d.fpTpledit);
      tplOpen = false;
      if (typeof A.miniPlay !== "function") { A.toast("หน้าฟาร์มยังโหลดไม่ครบ ลองเปิดเมนูใหม่", false); return true; }
      act("templateEdit", { tplId: d.fpTpledit });
      A.miniPlay({ persistent: true, title: "✏️ แก้แม่แบบในเกม", label: t ? t.name : "แม่แบบ", lines: [["มีกระถางนี้ใกล้ตัว", "แก้ที่กระถางนั้นเลย"], ["ไม่มี: มองที่พื้น", "วางกระถางชั่วคราว (G วาง)"], ["Q / E", "หมุน"], ["Backspace", "ยกเลิก"]], info: "ขั้น 2 ช่องปลูก · ขั้น 3 ลากพืช · Home บันทึก", onStop: () => act("buildStop", {}) });
      return true;
    }
    if (d.fpCandef && setDraft) { setDraft.can.model = F().canDefault; A.render(); return true; }
    if (d.fpHva && setDraft) {
      startBuild("hva", { sets: setDraft.harvest.sets || {} }, "🎬 ตั้งค่าแอนิเมชั่นตอนเก็บ", "กำลังตั้งในเกม", ["เลือกชุดในหน้าต่างขวามือ", "▶ ลองเก็บจริง ที่กระถางตรงหน้า", "✓ บันทึก หรือ Esc ยกเลิก"]);
      return true;
    }
    if (d.fpHvtry && setDraft) {
      act("hvTry", { sets: setDraft.harvest.sets || {} });
      mini({ seconds: 8, title: "▶ ลองเก็บตรงหน้า", label: "ชุดตอนเก็บ (ค่ากลาง)", onStop: () => act("previewStop", {}) });
      return true;
    }
    if (d.fpTrycan && setDraft) {
      act("previewCan", { can: setDraft.can });
      mini({ seconds: Math.ceil(Math.max(setDraft.can.sec, setDraft.can.clipSec || 0) + 1), title: "🫖 ลองบัวรดน้ำตรงหน้า", label: shortName(setDraft.can.model) || "บัว", onStop: () => act("previewStop", {}) });
      return true;
    }
    if (d.fpTryfx === "hv" && setDraft) { tryFx(setDraft.harvest.fx, "เอฟเฟกต์ตอนเก็บเสร็จ"); return true; }
    if (d.fpTryfx === "pv") { tryFx(fxPv.fx); return true; }
    if (d.fpPvwhere) { fxPv.where = d.fpPvwhere; A.render(); return true; }
    if (d.fpPvscale) { fxPv.scale = Number(d.fpPvscale) || 1; A.render(); return true; }
    if (d.fpGotpos && setDraft) {
      startBuild("got", { cfg: { steal: { text: setDraft.harvest.steal && setDraft.harvest.steal.text } } }, "📐 ตำแหน่งการ์ดแจ้งเตือน", "กำลังตั้งในเกม", ["ลากการ์ดไปวางบนจอ", "ล้อเมาส์ = ขนาด · Shift+ล้อ = ขนาดรูป", "Enter บันทึก · Esc ยกเลิก"]);
      return true;
    }
    if (d.fpGotreset) { if (await A.confirm("ใช้ตำแหน่งตั้งต้น? การ์ดได้รับอยู่ซ้ายกลางจอ ×1 และแถบขโมยอยู่บนกลางจอ ×1")) act("gotPosReset", {}); return true; }
    if (d.fpSetreset) { setDraft = null; A.render(); return true; }
    if (d.fpSetsave && setDraft) { reloadSet = true; act("settingsSave", setDraft); return true; }

    const a = d.fpA;
    if (!a) return false;
    switch (a) {
      case "typeDelete": typeDraft = null; act(a, { id: d.id }); break;
      case "pointDelete": ptSel = ""; act(a, { id: d.id }); break;
      case "plantRemove": act(a, { id: d.id }); break;
      case "pointHere": act(a, {}); break;
      default: return false;
    }
    return true;
  }

  // เวลา: ช่องตัวเลข + หน่วย
  function readTime(el) {
    const wrap = el.closest(".fp-time"); if (!wrap) return 0;
    const v = Number(wrap.querySelector("[data-fp-v]").value) || 0, u = wrap.querySelector("[data-fp-u]").value;
    return { sec: Math.max(0, Math.round(u === "min" ? v * 60 : v)), unit: u };
  }
  function setField(el, ds) {
    const v = el.type === "checkbox" ? el.checked : el.value;
    if (typeDraft) {
      if (ds.fpCopysrc !== undefined) { copySrc = v; rerender(); return; }
      if (ds.fpYitem) { if (!v) typeDraft.yields.splice(0, 1); else if (typeDraft.yields[0]) typeDraft.yields[0].itemId = v; else typeDraft.yields.push({ itemId: v, min: 1, max: 1 }); return; }   // v2.8.0 เลือกไอเท็มผลผลิตหลัก
      if (ds.fpT === "seed" && v !== typeDraft.seed) typeDraft.seedImage = "";   // เปลี่ยนเมล็ด = ใช้รูปของไอเท็มใหม่
      if (ds.fpTw !== undefined) { typeDraft.water = { on: true, every: 5, win: 3, ...(typeDraft.water || {}), [ds.fpTw]: Number(v) }; return; }   // v3.11.0
      if (ds.fpT !== undefined) { typeDraft[ds.fpT] = ["seedReturnPct", "maxPerPlayer"].includes(ds.fpT) ? Number(v) : v; return; }
      if (ds.fpSt) { const [i, k] = ds.fpSt.split(":"); typeDraft.stages[Number(i)][k] = k === "model" ? v : Number(v); return; }
      if (ds.fpSttime !== undefined) { const t = readTime(el); typeDraft.stages[Number(ds.fpSttime)].sec = t.sec; typeUnits[Number(ds.fpSttime)] = t.unit; return; }
      if (ds.fpY) { const [i, k] = ds.fpY.split(":"); const y = typeDraft.yields[Number(i)]; if (k === "max") { const m = Math.max(0, Math.trunc(Number(v) || 0)); y.max = m; y.min = Math.min(1, m); } else if (k === "pct") { y.pct = v === "" ? 100 : Math.max(0, Math.min(100, Math.trunc(Number(v) || 0))); } else { y[k] = k === "itemId" ? v : Number(v); } return; }
      if (ds.fpTfx1) { const v2 = String(v); typeDraft.fxSets = v2 === "" ? {} : v2 === "-" ? Object.fromEntries(FXORD.filter((k) => k !== "st").map((k) => [k, "-"])) : (() => { const i = v2.indexOf(":"); return { [v2.slice(0, i)]: v2.slice(i + 1) }; })(); return; }
      if (ds.fpTfx) { typeDraft.fxSets = { ...(typeDraft.fxSets || {}), [ds.fpTfx]: String(v) }; return; }
      if (ds.fpTps1) { const v2 = String(v); typeDraft.plantSets = v2 === "" ? {} : v2 === "-" ? Object.fromEntries(PLK.map(([k]) => [k, "-"])) : (() => { const i = v2.indexOf(":"); return { [v2.slice(0, i)]: v2.slice(i + 1) }; })(); return; }   // v2.8.0
      if (ds.fpTps) { typeDraft.plantSets = { ...(typeDraft.plantSets || {}), [ds.fpTps]: String(v) }; return; }   // v2.7.0
    }
    if (ds.fpTc) {
      const [id, k] = ds.fpTc.split(":"), dr = tDraft(id); if (!dr) return;
      if (k === "name") dr.name = String(v).slice(0, 30);
      else if (k === "size" && SIZES.includes(v)) dr.size = v;   // v2.8.0 ขนาดตั้งในแถว
      else if (k === "grow") setStageSec(dr, (Number(v) || 0) * ((tGrowU[id] || unitOf(stageSec(dr))) === "min" ? 60 : 1));
      else if (k === "growu") {   // v3.5.2 เปลี่ยนหน่วย = ตัวเลขเดิมกับหน่วยใหม่ (20 วินาที → 20 นาที) · เดิมเก็บวินาทีเท่าเดิม ตัวเลขเลยกลายเป็น 0/1200 และไม่นับว่าแก้
        const u = v === "min" ? "min" : "sec", g = el.closest("tr,.row,div") && el.closest("tr,.row,div").querySelector(`[data-fp-tc="${CSS.escape(id)}:grow"]`);
        const n = g ? Number(g.value) || 0 : Math.round(stageSec(dr) / ((tGrowU[id] || unitOf(stageSec(dr))) === "min" ? 60 : 1));
        tGrowU[id] = u; setStageSec(dr, n * (u === "min" ? 60 : 1));
      }
            else if (k === "ymax" && dr.yields[0]) { const m = Math.max(0, Math.trunc(Number(v) || 0)); dr.yields[0].max = m; dr.yields[0].min = Math.min(1, m); }   // v2.8.0 กรอกแค่สูงสุด สุ่ม 1..สูงสุด
      else if (k === "harvestClip") dr.harvestClip = v;
      if (openRow === id) typeUnits = tUnits[id];
      return;
    }
    if (ds.fpSprice) { shopSet(ds.fpSprice, { price: Math.max(0, Math.trunc(Number(v) || 0)) }); return; }
    if (ds.fpTrn && tplRain) { const str = ["plant", "clip"].includes(ds.fpTrn); tplRain.rain = { ...tplRain.rain, [ds.fpTrn]: str ? String(v).trim() : Number(v) }; tplRain.dirty = true; return; }   // v3.13.1
    if (setDraft) {
      if (ds.fpS) { setDraft[ds.fpS] = Number(v); return; }
      if (ds.fpLblz) { setDraft.label = { ...(setDraft.label || {}), zCm: Math.trunc(Number(v) || 0) }; return; }
      if (ds.fpHpz) { setDraft.prompt = { ...(setDraft.prompt || {}), harvestZ: Math.max(-100, Math.min(300, Math.trunc(Number(v) || 0))) }; return; }
      if (ds.fpKey) { setDraft.keys[ds.fpKey] = String(v).trim().toLowerCase(); return; }
      if (ds.fpMana) { setDraft.manaBySize[ds.fpMana] = Math.max(0, Math.trunc(Number(v) || 0)); return; }
      if (ds.fpRn) { const str = ["plant", "clip"].includes(ds.fpRn); setDraft.can = { ...setDraft.can, rain: { ...(setDraft.can.rain || {}), [ds.fpRn]: str ? String(v).trim() : Number(v) } }; return; }   // v3.13.0
      if (ds.fpGf) { setDraft.gfert = { ...(setDraft.gfert || {}), [ds.fpGf]: ds.fpGf === "id" ? String(v).trim() : Number(v) }; return; }   // v3.13.0
      if (ds.fpGn) { setDraft.gnome = { ...(setDraft.gnome || {}), [ds.fpGn]: Number(v) }; return; }   // v3.15.0 🐾
      if (ds.fpAq) { setDraft.aqua = { ...(setDraft.aqua || {}), [ds.fpAq]: ds.fpAq === "fx" ? String(v).trim() : Number(v) }; return; }   // v3.11.0
      if (ds.fpCpr || ds.fpCpi || ds.fpCps || ds.fpCpl) {   // v3.8.0 สูตรทำปุ๋ย · v3.10.0 ป้ายถัง
        const cp = (setDraft.compost = { text: "หมักปุ๋ย", perPlayer: 1, recipes: [], ...(setDraft.compost || {}) });
        if (ds.fpCpl) { cp.label = { ...(cp.label || {}), [ds.fpCpl]: Number(v) }; return; }
        if (ds.fpCps) { cp[ds.fpCps] = ds.fpCps === "perPlayer" ? Math.max(1, Math.trunc(Number(v) || 1)) : String(v); return; }
        if (ds.fpCpr) { const [i, k] = ds.fpCpr.split(":"); const r = cp.recipes[Number(i)]; if (r) r[k] = k === "min" || k === "n" ? Number(v) : String(v); return; }
        const [ri, gi, k] = ds.fpCpi.split(":"); const g = ((cp.recipes[Number(ri)] || {}).ings || [])[Number(gi)]; if (g) g[k] = k === "n" ? Math.max(1, Math.trunc(Number(v) || 1)) : String(v); return;
      }
      if (ds.fpFert) { const [i, k] = ds.fpFert.split(":"); const x = setDraft.ferts[Number(i)]; if (x) x[k] = v; return; }
      if (ds.fpFabs) { const [i, k] = ds.fpFabs.split(":"); const x = setDraft.ferts[Number(i)]; if (x) { x.ab = x.ab || {}; x.ab[k] = String(v); } rerender(); return; }
      if (ds.fpFab) { const [i, k] = ds.fpFab.split(":"); const x = setDraft.ferts[Number(i)]; if (x) { x.ab = x.ab || {}; x.ab[k] = Number(v); } return; }
      if (ds.fpPr) { setDraft.prompt = { ...(setDraft.prompt || {}), [ds.fpPr]: String(v) }; return; }
      if (ds.fpStealtext) { setDraft.harvest.steal = { ...(setDraft.harvest.steal || {}), text: String(v) }; A.render(); return; }
      if (ds.fpHexin) { let x = String(v).trim(); if (x && x[0] !== "#") x = "#" + x; if (/^#[0-9a-f]{6}$/i.test(x)) { setDraft.harvest.hex = x.toLowerCase(); A.render(); } else A.toast("รหัสสีต้องเป็นแบบ #RRGGBB เช่น #F3D58E", false); return; }
      if (ds.fpGotsec) { setDraft.harvest.got = { ...(setDraft.harvest.got || {}), sec: Number(v) || 4 }; return; }
      if (ds.fpCan) { setDraft.can[ds.fpCan] = String(v).trim(); return; }
      if (ds.fpCanv) { setDraft.can[ds.fpCanv] = Number(v); return; }
      if (ds.fpHvfx1) { const v2 = String(v), i = v2.indexOf(":"); setDraft.harvest.sets = v2 === "" ? {} : { [v2.slice(0, i)]: v2.slice(i + 1) }; return; }   // v2.8.0
      if (ds.fpHvfx) { setDraft.harvest.sets = { ...(setDraft.harvest.sets || {}), [ds.fpHvfx]: String(v) }; return; }
      if (ds.fpHv) { setDraft.harvest[ds.fpHv] = ds.fpHv === "holdSec" || ds.fpHv === "whoMin" ? Number(v) : v; return; }
    }
  }
  function onInput(e) {
    const el = e.target, ds = el.dataset || {};
    if (el.id === "farm-plq") {
      plantQ = el.value; const q = plantQ.toLowerCase();
      document.querySelectorAll("#farm-plrows tr[data-farm-q]").forEach((r) => { r.style.display = !q || r.dataset.farmQ.includes(q) ? "" : "none"; });
      return;
    }
    if (el.id === "fp-shopq") {
      shopQ = el.value; const q = shopQ.trim().toLowerCase(); let n = 0;
      document.querySelectorAll(".fp-sddl [data-fp-shopsel]").forEach((b) => { const ok = !q || b.textContent.toLowerCase().includes(q); b.style.display = ok ? "" : "none"; if (ok) n++; });
      const none = document.querySelector(".fp-sddl .fp-sddnone"); if (none) none.style.display = n ? "none" : "";
      return;
    }
    if (el.id === "fp-tplname") { tplName = el.value; return; }
    if (el.id === "fp-propq") { propQ = el.value; return; }
    const LIVE = { "fp-tq": (v) => { tQ = v; }, "fp-tplq": (v) => { tplQ = v; }, "fp-applyq": (v) => { if (applyPick) applyPick.q = v; }, "fp-ptq": (v) => { ptQ = v; }, "fp-plq2": (v) => { plantQ = v; }, "fp-mq": (v) => { mQ = v; } };
    if (LIVE[el.id]) {   // v2.4.0 ช่องค้นหา: กรองทันที แล้วกลับไปพิมพ์ต่อ
      LIVE[el.id](el.value); const pos = el.selectionStart, id = el.id; A.render();
      const n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch { /* ไม่เป็นไร */ } }
      return;
    }
    if (el.id === "fp-newtplq") {   // ค้นหาโมเดลกระถาง
      newQ = el.value; const q = newQ.trim().toLowerCase();
      document.querySelectorAll("[data-fp-newmodel]").forEach((r) => { r.style.display = !q || r.dataset.fpNewmodel.toLowerCase().includes(q) ? "" : "none"; });
      return;
    }
    if (el.id === "fp-newtplname" || el.id === "fp-newtplpath") { if (newTpl) newTpl[el.id === "fp-newtplname" ? "name" : "model"] = el.value; return; }
    if (el.id === "fp-imgq") {
      const q = el.value.trim().toLowerCase();
      document.querySelectorAll(".fp-imggrid [data-q]").forEach((b) => { b.style.display = !q || b.dataset.q.includes(q) ? "" : "none"; });
      return;
    }
    if (el.tagName === "SELECT") return;   // select: ใช้ onChange
    if (el.classList && el.classList.contains("fp-fxp")) return;   // path เอง: ใช้ onChange
    if (ds.fpTplname !== undefined) return;
    if (ds.fpBinname !== undefined || ds.fpBinscale !== undefined || ds.fpBinmodel !== undefined) return;
    setField(el, ds);
    if (ds.fpHv === "text") { const box = document.querySelector(".fp-holdbox"); if (box) box.innerHTML = holdPreview(setDraft.harvest); }
  }
  function onChange(e) {
    const el = e.target, ds = el.dataset || {};
    if (el.id === "fp-propq") { propQ = el.value; rerender(); return; }
    if (el.id === "fp-pvfx") { fxPv.fx = el.value; return; }
    if (ds.fpTplname) { act("templateRename", { id: ds.fpTplname, name: el.value }); return; }
    if (ds.fpBinname) { act("binSave", { id: ds.fpBinname, name: el.value }); return; }   // v3.8.0 ถังหมัก: พิมพ์เสร็จ (ออกจากช่อง) = บันทึก
    if (ds.fpBinscale) { act("binSave", { id: ds.fpBinscale, scale: Number(el.value) || 1 }); return; }
    if (ds.fpBinmodel) { act("binSave", { id: ds.fpBinmodel, model: String(el.value || "").trim() }); return; }   // v3.10.0 โมเดลต่อถัง
    if (ds.fpPtarea) { ptArea = el.value; rerender(); return; }
    if (ds.fpPtsort) { ptSort = el.value; rerender(); return; }
    if (ds.fpPlarea) { plArea = el.value; rerender(); return; }
    if (ds.fpPlsort) { plSort = el.value; rerender(); return; }
    if (ds.fpPtareaone) { act("pointsSet", { ids: [ds.fpPtareaone], area: el.value }); return; }
    if (ds.fpSsell) { shopSet(ds.fpSsell, { sell: el.checked }); rerender(); return; }
    if (el.classList && el.classList.contains("fp-fxp")) {
      // ชื่อไฟล์เอฟเฟกต์ที่วางเอง: ตัดช่องว่าง/เครื่องหมายคำพูดออก รับแบบ NS_x หรือ NS_x.NS_x
      let v = el.value.trim().replace(/^["']|["']$/g, "");
      if (!v) return;
      if (!/^\/Game\/[A-Za-z0-9_\-./]+$/.test(v) || v.includes("..")) { A.toast("path ต้องขึ้นต้นด้วย /Game/ และมีแค่ตัวอังกฤษ ตัวเลข _ - . /", false); return; }
      if (!/\.[^/]+$/.test(v)) { const n = v.split("/").pop(); v = `${v}.${n}`; }
      el.value = v;
      setField(el, ds);
      el.value = "";
      A.toast("ใส่เอฟเฟกต์แล้ว · กด 👁 ลองดู แล้วกดบันทึก");
      rerender();
      return;
    }
    if (ds.fpProp && propPick) { if (el.checked) propPick.ids.add(ds.fpProp); else propPick.ids.delete(ds.fpProp); rerender(); return; }
    if (ds.fpPropall && propPick) { propPick.all = el.checked; rerender(); return; }
    if (ds.fpFabk && setDraft) {   // v2.3.4 เปลี่ยนชนิดความสามารถ (ค่าเริ่มต้นของชนิดใหม่)
      const [i, k] = ds.fpFabk.split(":"), x = setDraft.ferts[Number(i)], nk = el.value;
      if (x && nk !== k && (FAB[nk] || FAB_FX[nk])) { const ab = {}; for (const [kk, vv] of Object.entries(x.ab || {})) { if (kk === k) ab[nk] = FAB[nk] ? FAB[nk][2] : ""; else ab[kk] = vv; } x.ab = ab; }
      rerender(); return;
    }
    if (ds.fpPtname) { const name = String(el.value || "").trim(); if (name) act("pointSave", { id: ds.fpPtname, name }); return; }
    setField(el, ds);
    // ช่องที่เปลี่ยนหน้าตา: วาดใหม่
    if (ds.fpTc || ds.fpTfx1 || ds.fpTps1 || ds.fpHvfx1 || ds.fpYitem || ds.fpKey || ds.fpFab || ds.fpHv === "whoMin" || ds.fpU !== undefined || ds.fpT === "seed" || ds.fpSt || ds.fpSprice || ds.fpCan === "model" || ds.fpCan === "fx" || ds.fpHv === "fx" || (ds.fpY && /:(min|max|itemId)$/.test(ds.fpY))) rerender();
  }
  // เมนูแอดมินส่งคลิกให้เฉพาะ <button> · ช่องพืช/แถวจุดปลูก/จุดช่อง จัดการเองตรงนี้
  // v3.2.1 ฟังที่ window (ก่อนเมนู Home) · เดิมฟังที่ document แล้วเมนู Home หยุดคลิกไว้ก่อนถึง = ติ๊กการ์ด/แถวไม่ได้
  // + ช่องติ๊กทั้งหมดบนหัวรายการจุดปลูก/รายการพืช (ptickall/pltickall) ที่ไม่เคยถูกลงทะเบียน
  const CLICKABLE = "[data-fp-allow],[data-fp-openr],[data-fp-pt],[data-fp-tick],[data-fp-oncard],[data-fp-applytick],[data-fp-ptick],[data-fp-pltick],[data-fp-ptickall],[data-fp-pltickall]";
  window.addEventListener("click", (e) => {
    const t = e.target;
    if (!t || !t.closest || !F() || t.closest("button, input, select, textarea, label")) return;
    const el = t.closest(CLICKABLE);
    if (el) onClick(e, el, el.dataset);
  }, true);
  // ปิดช่องเลือกร้านเมื่อคลิกข้างนอก
  document.addEventListener("mousedown", (e) => {
    if (!shopDD || !e.target.closest || e.target.closest(".fp-sdd")) return;
    shopDD = false; shopQ = ""; A.render();
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && shopDD) { e.stopPropagation(); shopDD = false; A.render(); } }, true);
  // ลากพืชข้ามกล่อง
  document.addEventListener("dragstart", (e) => { const it = e.target.closest && e.target.closest("[data-fp-drag]"); if (it) { e.dataTransfer.setData("text/plain", it.dataset.fpDrag); e.dataTransfer.effectAllowed = "move"; } });
  document.addEventListener("dragover", (e) => { if (e.target.closest && e.target.closest("[data-fp-drop]")) e.preventDefault(); });
  document.addEventListener("drop", (e) => {
    const col = e.target.closest && e.target.closest("[data-fp-drop]"); if (!col) return;
    e.preventDefault();
    const [side, id] = String(e.dataTransfer.getData("text/plain") || "").split(":");
    if (!id || side === col.dataset.fpDrop) return;
    act("typeAllow", { id, on: col.dataset.fpDrop === "r" });
  });

  function onData() {
    if (!F()) return;
    if (typeDraft && !F().types.some((t) => t.id === typeDraft.id)) typeDraft = null;
    if (pending === "type") { pending = ""; typeDraft = null; }
    if (pending === "types") { pending = ""; tDrafts = {}; tUnits = {}; }
    for (const id of Object.keys(tDrafts)) if (!tOrig(id)) { delete tDrafts[id]; delete tUnits[id]; }
    if (openRow && !tOrig(openRow)) openRow = "";
    if (tView === "table" || openRow) { typeDraft = openRow ? tDraft(openRow) : null; typeUnits = openRow ? tUnits[openRow] : []; }
    if (reloadSet) { reloadSet = false; setDraft = null; }
    if (ptSel && !F().points.some((x) => x.id === ptSel)) ptSel = "";
    // ร้าน: ล้างแถวที่ตรงกับของจริงแล้ว
    const sh = (F().shops || []).find((x) => x.id === shopSel);
    for (const [seed, d] of Object.entries(shopDraft)) { const line = sh && ((shopMode === "buy" ? sh.buy : sh.stock) || []).find((x) => x.itemId === seed); if (d.sell === !!line && (!d.sell || Number(d.price) === Number(line.price))) delete shopDraft[seed]; }
  }
  function onEvent(name, data) {
    if (name === "farm.build" && data && typeof A.miniUpdate === "function") A.miniUpdate({ info: data.info });
    if (name === "farm.hpSaved" && data) { if (setDraft) { setDraft.prompt = { ...setDraft.prompt, ...data.prompt }; setDraft.label = { ...setDraft.label, ...data.label }; } try { F().settings.prompt = data.prompt; F().settings.label = data.label; } catch { /* ไม่เป็นไร */ } A.render(); }
    if (name === "farm.hvaSaved" && data && data.sets) { if (setDraft) setDraft.harvest.sets = { ...data.sets }; try { F().settings.harvest.sets = data.sets; } catch { /* ไม่เป็นไร */ } A.render(); return; }
    if (name === "farm.gotSaved" && data) { for (const k of ["got", "steal"]) { if (setDraft && data[k]) setDraft.harvest[k] = { ...setDraft.harvest[k], ...data[k] }; try { F().settings.harvest[k] = { ...F().settings.harvest[k], ...data[k] }; } catch { /* ไม่เป็นไร */ } } A.render(); return; }
    if (name === "farm.rainSaved" && data && data.can) {   // v3.14.0 บันทึกฝนจากในเกม → ร่างในหน้าตรงกัน
      if (data.tplId) { if (tplRain && tplRain.id === data.tplId) tplRain = { id: data.tplId, style: "rain", rain: { ...(data.can.rain || {}) }, dirty: false }; }
      else { if (setDraft) setDraft.can = { ...setDraft.can, style: "rain", rain: { ...(data.can.rain || {}) } }; try { F().settings.can = data.can; } catch { /* ไม่เป็นไร */ } }
    }
    if (name === "farm.canSaved" && data && data.can) { if (setDraft) setDraft.can = { ...setDraft.can, ...data.can }; try { F().settings.can = data.can; } catch { /* ไม่เป็นไร */ } A.render(); }
    if (name === "farm.open" && data && data.kind === "point") { pendingPt = data.id; A.setSub(TAB, "points"); }
    if (name === "farm.open" && data && data.kind === "tpl") { tplSel = data.id; A.render(); }
  }

  // v2.1.0 ฟอนต์ Sarabun/Taviraj + หน้าต่างกว้าง 1,280 เฉพาะตอนเปิดแท็บฟาร์ม
  const root = (fn) => (...a) => `<div class="fp-root">${fn(...a)}</div>`;
  (() => {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = BASE + "fonts/fonts.css"; document.head.appendChild(l);
    let wide = false, saved = null;
    const fit = () => {
      const panel = document.querySelector("section.panel"); if (!panel) return;
      const on = !!document.querySelector(".fp-root");
      if (on === wide) return;
      wide = on;
      document.body.classList.toggle("fp-on", on);   // v2.1.2 ฟอนต์ทั้งหน้าต่าง F6 (หัว แถบแท็บ เมนูซ้าย แถบย่อ) ตอนอยู่แท็บฟาร์ม
      if (on) { saved = { w: panel.style.width, h: panel.style.height }; panel.style.width = "min(1280px,96vw)"; panel.style.height = "88vh"; }
      else if (saved) { panel.style.width = saved.w; panel.style.height = saved.h; }
    };
    new MutationObserver(fit).observe(document.body, { childList: true, subtree: true });
  })();
  function register() {
    const has = (...k) => !!F() && k.some((x) => P(x));
    A.registerExt({
      id: "farm",
      tabs: [{ id: TAB, label: "🌱 ระบบเพาะปลูก", show: () => has("farmTypes", "farmPoints", "farmView", "farmRemove", "farmSettings"), subs: [
        { id: "templates", label: "📋 แม่แบบกระถาง", show: () => has("farmPoints"), render: root(templatesPage) },
        { id: "types", label: "🌿 ตั้งค่าพืช", show: () => has("farmTypes"), render: root(typesPage) },
        { id: "points", label: "🪴 จุดปลูก", show: () => has("farmPoints"), render: root(pointsPage) },
        { id: "settings", label: "⚙️ ตั้งค่าฟาร์ม", show: () => has("farmSettings"), render: root(settingsPage) },
        { id: "plants", label: "🌱 ต้นที่ปลูกอยู่", show: () => has("farmView", "farmRemove"), render: root(plantsPage) },
      ] }],
      logTypes: ["farmPlant", "farmHarvest", "farmCompost", "farmCompostTake", "farmBin", "farmGone", "farmRemove", "farmType", "farmPoint", "farmTemplate", "farmShop", "farmSettings"],
      onClick, onInput, onChange, onData, onEvent,
    });
  }
  let tries = 0;
  const go = () => { if (window.PKBagExt || tries++ > 30) register(); else setTimeout(go, 100); };
  const sc = document.createElement("script");
  sc.src = BASE + "game-plants.js";
  sc.onload = go; sc.onerror = go;
  document.head.appendChild(sc);
})();
