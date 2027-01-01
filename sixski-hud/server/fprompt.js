// =====================================================================
// v3.12.0 ป้าย F ตัวกลาง: หน้าตาป้ายปุ่ม F ของทุกระบบตั้งที่เดียว (หน้า "ป้าย F" ในเมนู ADMIN)
// - ค่ากลาง: หน้าตา (สไตล์ สี วง พื้นหลัง ขนาด) + ปุ่ม ชื่อป้าย ความสูง ระยะที่เห็น
// - แต่ละระบบตั้งทับได้ 4 อย่าง: ปุ่ม · ชื่อป้าย · ความสูง · ระยะที่เห็น (ช่องว่าง = ใช้ค่ากลาง)
// - resource อื่นเรียก api.fprompt.register(id, {...}) ตอนเปิด → ขึ้นในรายการเอง ไม่ต้องเพิ่มเอง
//   ครั้งแรกที่ระบบลงทะเบียน จะจำค่าที่ระบบนั้นใช้อยู่เป็นค่าของระบบ (หน้าตาในเกมไม่เปลี่ยน)
// v3.14.0 ทุกระบบที่กดปุ่มตอนยืนใกล้จุดใช้ที่นี่ · ชื่อป้ายใส่ {ชื่อ} ได้ = ชื่อของจุดนั้น (ร้าน สนาม ดันเจียน)
// ข้อมูล: data\sixski-hud\fprompt.json = { look, lookFrom, def, sys, known }
// =====================================================================
const fs = require("fs");

const STYLES = ["ring", "bar"], BGS = ["game", "gold", "image"];
const LOOK_DEF = { style: "ring", hex: "#f5d27a", ringSz: 1, ringW: 2, bg: "game", bgImage: "", scale: 1 };
const DEF_DEF = { key: "f", text: "", zCm: 45, rangeM: 2 };
const FIELDS = ["key", "text", "zCm", "rangeM"];
// ปุ่มที่เกมหรือสคริปต์อื่นใช้อยู่แล้ว (กดแล้วชนกัน)
const GAME_KEYS = ["t", "pageup", "page_up", "prior", "escape", "esc", "tab", "enter", "w", "a", "s", "d", "space", "shift", "ctrl", "alt"];
const SYS_MAX = 200;

const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
const cleanKey = (v) => String(v ?? "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
const cleanText = (v) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, 40);
const cleanId = (v) => String(v ?? "").trim().replace(/[^A-Za-z0-9_.:-]/g, "").slice(0, 60);
function cleanLook(x, prev) {
  const p = { ...LOOK_DEF, ...(prev || {}) }, o = x && typeof x === "object" ? x : {};
  return {
    style: STYLES.includes(o.style) ? o.style : p.style,
    hex: /^#[0-9a-f]{6}$/i.test(String(o.hex || "")) ? String(o.hex).toLowerCase() : p.hex,
    ringSz: Math.round(num(o.ringSz ?? p.ringSz, 0.6, 2, 1) * 10) / 10,
    ringW: int(o.ringW ?? p.ringW, 1, 3, 2),
    bg: BGS.includes(o.bg) ? o.bg : p.bg,
    bgImage: typeof (o.bgImage ?? p.bgImage) === "string" ? String(o.bgImage ?? p.bgImage).slice(0, 200) : "",
    scale: Math.round(num(o.scale ?? p.scale, 0.5, 3, 1) * 100) / 100,
  };
}
function cleanDef(x, prev) {
  const p = { ...DEF_DEF, ...(prev || {}) }, o = x && typeof x === "object" ? x : {};
  return { key: cleanKey(o.key ?? p.key) || "f", text: cleanText(o.text ?? p.text), zCm: int(o.zCm ?? p.zCm, -200, 1000, 45), rangeM: Math.round(num(o.rangeM ?? p.rangeM, 0.5, 30, 2) * 10) / 10 };
}
/** ค่าที่ระบบตั้งทับ: เก็บเฉพาะช่องที่ตั้ง (ว่าง / null = ใช้ค่ากลาง) */
function cleanOver(x) {
  const o = x && typeof x === "object" ? x : {}, out = {};
  if (o.key != null && cleanKey(o.key)) out.key = cleanKey(o.key);
  if (o.text != null && cleanText(o.text)) out.text = cleanText(o.text);
  if (o.zCm != null && o.zCm !== "" && Number.isFinite(Number(o.zCm))) out.zCm = int(o.zCm, -200, 1000, 45);
  if (o.rangeM != null && o.rangeM !== "" && Number.isFinite(Number(o.rangeM))) out.rangeM = Math.round(num(o.rangeM, 0.5, 30, 2) * 10) / 10;
  return out;
}
function cleanStore(d) {
  const x = d && typeof d === "object" ? d : {}, sys = {}, known = {};
  for (const [id0, v] of Object.entries(x.sys && typeof x.sys === "object" ? x.sys : {}).slice(0, SYS_MAX)) { const id = cleanId(id0); if (id) sys[id] = cleanOver(v); }
  for (const [id0, v] of Object.entries(x.known && typeof x.known === "object" ? x.known : {}).slice(0, SYS_MAX)) {
    const id = cleanId(id0); if (!id || !v) continue;
    known[id] = { name: cleanText(v.name) || id, res: cleanId(v.res), at: Number(v.at) || 0 };
  }
  return { look: cleanLook(x.look), lookFrom: cleanId(x.lookFrom), def: cleanDef(x.def), sys, known };
}

function createFPrompt({ file, readJson, writeJson, res, version, api, nameOf, send, players }) {
  let store = cleanStore(readJson(file, {})), lastErr = "";
  const live = new Map();   // id → { res, onChange } (ระบบที่เปิดอยู่รอบนี้)
  function saveNow() { try { writeJson(file, store); lastErr = ""; } catch (e) { lastErr = e.message; console.error(`[${res}] save fprompt failed: ${e.message}`); } return lastErr; }

  /** ค่าที่ระบบ id ใช้จริง = ค่ากลาง ทับด้วยค่าของระบบ */
  function cfg(id) {
    const o = store.sys[cleanId(id)] || {}, d = store.def;
    const out = { look: { ...store.look }, key: o.key || d.key, text: o.text || d.text, zCm: o.zCm ?? d.zCm, rangeM: o.rangeM ?? d.rangeM, own: { ...o } };
    return out;
  }
  // v3.14.0 ส่งค่าของทุกระบบให้เครื่องผู้เล่น (ตัวกลางวาดป้ายและรับปุ่มให้ระบบที่ส่ง portkey:fShow)
  function clientConf() {
    const b = api("Portkey_Bag", "items"), L = store.look, img = L.bg === "image" && L.bgImage;
    const bgUrl = !img ? "" : /^(https?:|\/|fw:)/.test(img) ? img : ((b && b.imageBase) || "/Portkey_Bag/ui/") + img;
    return { look: { ...L, bgUrl }, sys: Object.fromEntries([...live.keys()].map((id) => { const c = cfg(id); return [id, { key: c.key, text: c.text, zCm: c.zCm, rangeM: c.rangeM }]; })) };
  }
  function push(p) { if (send) { try { send(p, "sxhud:fp", clientConf()); } catch { /* ออกไปแล้ว */ } } }
  let pushT = null;   // หลายระบบลงทะเบียนพร้อมกันตอนเปิดเซิร์ฟ = ส่งรอบเดียว
  function pushSoon() { if (!send || !players || pushT) return; pushT = setTimeout(() => { pushT = null; for (const p of players()) push(p); }, 200); }
  function notify(only) {
    pushSoon();
    for (const [id, l] of live) {
      if (only && only !== id) continue;
      if (typeof l.onChange === "function") { try { l.onChange(cfg(id)); } catch (e) { console.error(`[${res}] fprompt onChange ${id} failed: ${e && e.message}`); } }
    }
  }
  /**
   * resource อื่นลงทะเบียนป้าย F ของตัวเอง (เรียกซ้ำได้ทุกครั้งที่เปิด)
   * info = { name, res, key, text, zCm, rangeM, look, onChange(cfg) }
   * ครั้งแรก: ค่าที่ส่งมา = ค่าของระบบ · look = หน้าตาที่ใช้อยู่ (ใช้เป็นค่ากลางถ้ายังไม่มีใครตั้ง)
   */
  function register(id0, info) {
    const id = cleanId(id0); if (!id) return null;
    const i = info && typeof info === "object" ? info : {};
    if (!store.known[id] && Object.keys(store.known).length >= SYS_MAX) return null;
    const first = !store.known[id];
    store.known[id] = { name: cleanText(i.name) || id, res: cleanId(i.res), at: Date.now() };
    if (first && !store.sys[id]) {
      const o = cleanOver(i);
      // ค่าที่ตรงกับค่ากลางอยู่แล้วไม่ต้องจำ (จะได้เปลี่ยนตามค่ากลาง)
      for (const k of FIELDS) if (o[k] !== undefined && o[k] === store.def[k]) delete o[k];
      store.sys[id] = o;
    }
    if (!store.lookFrom && i.look && typeof i.look === "object") { store.look = cleanLook(i.look, store.look); store.lookFrom = id; }
    live.set(id, { res: cleanId(i.res), onChange: i.onChange });
    saveNow(); refresh(); pushSoon();
    return cfg(id);
  }
  function unregisterRes(r) { for (const [id, l] of [...live]) if (l.res === r) { live.delete(id); pushSoon(); } refresh(); }

  // ---------------- หน้าแอดมิน ----------------
  const PAGE_ID = "fprompt";
  const can = (p) => { const a = api("sixski-admin", "can"); try { return !!(a && a.can(p, "needsCfg")); } catch { return false; } };
  function clashes() {
    const out = {};
    for (const id of Object.keys(store.known)) {
      const k = cfg(id).key, why = [];
      if (GAME_KEYS.includes(k)) why.push("ปุ่มนี้เกมหรือสคริปต์อื่นใช้อยู่");
      if (why.length) out[id] = why;
    }
    return out;
  }
  function state() {
    const list = Object.entries(store.known).map(([id, k]) => ({ id, name: k.name, res: k.res, on: live.has(id), own: store.sys[id] || {}, eff: (({ key, text, zCm, rangeM }) => ({ key, text, zCm, rangeM }))(cfg(id)) }))
      .sort((a, b) => a.res.localeCompare(b.res) || a.name.localeCompare(b.name));
    return { version, look: store.look, def: store.def, list, clash: clashes(), gameKeys: GAME_KEYS, err: lastErr };
  }
  function refresh() { const a = api("sixski-admin", "refreshPage"); if (a) { try { a.refreshPage(PAGE_ID); } catch { /* เมนูปิดอยู่ */ } } }
  function done(msg, only) { const e = saveNow(); notify(only); refresh(); return e ? { error: `บันทึกไฟล์ไม่ได้: ${e}` } : msg; }
  const ACTS = {
    // ค่ากลาง: หน้าตา + ค่าเริ่มต้น
    saveDef(p, d) {
      store.look = cleanLook(d.look, store.look); store.lookFrom = store.lookFrom || "admin";
      store.def = cleanDef(d.def, store.def);
      console.log(`[${res}] F prompt defaults changed by ${nameOf(p)}`);
      return done("บันทึกค่ากลางแล้ว ทุกระบบที่ไม่ได้ตั้งเองเปลี่ยนตามทันที");
    },
    // ค่าของระบบเดียว (ช่องว่าง = ใช้ค่ากลาง)
    saveSys(p, d) {
      const id = cleanId(d.id); if (!store.known[id]) return { error: "ไม่พบระบบนี้แล้ว" };
      store.sys[id] = cleanOver(d.v);
      console.log(`[${res}] F prompt of ${id} changed by ${nameOf(p)}`);
      return done(`บันทึกป้าย F ของ ${store.known[id].name} แล้ว`, id);
    },
    resetSys(p, d) { const id = cleanId(d.id); if (!store.known[id]) return { error: "ไม่พบระบบนี้แล้ว" }; store.sys[id] = {}; return done(`${store.known[id].name} กลับไปใช้ค่ากลางแล้ว`, id); },
    // ลบระบบที่เลิกใช้แล้ว (ไม่ได้เปิดอยู่) ออกจากรายการ
    forget(p, d) { const id = cleanId(d.id); if (live.has(id)) return { error: "ระบบนี้ยังเปิดอยู่ ลบไม่ได้" }; delete store.known[id]; delete store.sys[id]; return done("เอาออกจากรายการแล้ว"); },
  };
  function registerPage() {
    const a = api("sixski-admin", "registerPage"); if (!a) return false;
    try {
      return a.registerPage({ id: PAGE_ID, name: "ป้าย F", resource: res, script: `/${res}/ui/admin-fprompt.js?v=${version}`, style: `/${res}/ui/admin-fprompt.css?v=${version}`, show: can, state,
        act(p, type, d) { const fn = Object.prototype.hasOwnProperty.call(ACTS, type) ? ACTS[type] : null; if (!fn) return null; if (!can(p)) return { error: "คุณไม่มีสิทธิ์ตั้งค่านี้" }; return fn(p, d || {}); } });
    } catch (e) { console.error(`[${res}] register F prompt page failed: ${e.message}`); return false; }
  }
  function unregisterPage() { const a = api("sixski-admin", "unregisterPage"); if (a) { try { a.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } } }
  const check = () => `F prompt: ${Object.keys(store.known).length} systems (${live.size} running), default key ${store.def.key.toUpperCase()} - file ${lastErr ? `FAIL ${lastErr}` : fs.existsSync(file) ? "OK" : "not saved yet"}`;
  const apiObj = { register, cfg, look: () => ({ ...store.look }), gameKeys: () => [...GAME_KEYS] };
  return { api: apiObj, push, register, cfg, unregisterRes, state, act: (p, t, d) => ACTS[t](p, d || {}), registerPage, unregisterPage, saveNow, check };
}
module.exports = { createFPrompt, cleanLook, cleanDef, cleanOver, LOOK_DEF, DEF_DEF, GAME_KEYS };
