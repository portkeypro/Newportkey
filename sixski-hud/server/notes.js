// =====================================================================
// แจ้งเตือนกลาง (ฝั่งเซิร์ฟ): ค่าที่แอดมินแก้ · ข้อความใหม่ที่ยังไม่รู้จัก · หน้า "แจ้งเตือน" ในเมนูแอดมิน
// ข้อมูล: data\sixski-hud\notes.json = { over, fx, seen } (ความหมายของค่าอยู่ใน ui/note/core.js)
// =====================================================================
const fs = require("fs");

const SEEN_MAX = 80, SEEN_PER_MIN = 12;

function createNotes({ core, file, readJson, writeJson, send, all, res, version, api, nameOf }) {
  const clean = (d) => {
    const x = d && typeof d === "object" ? d : {}, over = {}, fx = {}, seen = [];
    for (const r of core.RULES) if (x.over && x.over[r.id]) over[r.id] = core.cleanOver(x.over[r.id], r);
    for (const f of core.FX) if (!f.must && x.fx && x.fx[f.id] === false) fx[f.id] = false;
    for (const s of Array.isArray(x.seen) ? x.seen : []) {
      if (!s || typeof s.key !== "string" || !s.key || typeof s.res !== "string" || !core.SYS[s.res]) continue;
      const o = { key: s.key.slice(0, 120), res: s.res, text: String(s.text || s.key).slice(0, 160), ok: ["good", "bad", "warn"].includes(s.ok) ? s.ok : "", at: Number(s.at) || 0 };
      if (s.over) o.over = core.cleanOver(s.over, core.seenRule(o));
      if (!seen.some((y) => y.key === o.key && y.res === o.res)) seen.push(o);
    }
    return { over, fx, seen };
  };
  let store = clean(readJson(file, {})), timer = null, lastErr = "";
  function saveNow() {
    if (timer) { clearTimeout(timer); timer = null; }
    try { writeJson(file, store); lastErr = ""; } catch (e) { lastErr = e.message; console.error(`[${res}] save notes failed: ${e.message}`); }
    return lastErr;
  }
  const saveSoon = () => { if (!timer) timer = setTimeout(() => { timer = null; saveNow(); }, 5000); };

  const view = () => ({ over: store.over, fx: store.fx, seen: store.seen.filter((s) => s.over) });
  const push = (p) => send(p, "sxhud:notes", view());
  const pushAll = () => { for (const p of all()) push(p); };

  // ---------------- ข้อความที่ไม่ตรงกติกาใด ----------------
  const rate = new Map();   // player.id → { at, n } (รอบออนไลน์นี้เท่านั้น)
  function seen(p, d) {
    const r = String((d && d.res) || ""), text = core.strip(String((d && d.text) || "")).slice(0, 160);
    if (!core.SYS[r] || !text) return false;
    const now = Date.now(), q = rate.get(p.id);
    if (!q || now - q.at > 60000) rate.set(p.id, { at: now, n: 1 }); else if (++q.n > SEEN_PER_MIN) return false;
    const c = core.classify(core.merged(store), { res: r, text, ok: d.ok }), key = core.keyOf(text);
    if (c.known) return false;
    const old = store.seen.find((s) => s.key === key && s.res === r);
    if (old) { old.at = now; return false; }
    store.seen.push({ key, res: r, text, ok: ["good", "bad", "warn"].includes(d.ok) ? d.ok : "", at: now });
    // เต็ม: ทิ้งอันเก่าสุดที่ยังไม่ได้ตั้งค่า
    while (store.seen.filter((s) => !s.over).length > SEEN_MAX) { const l = store.seen.filter((s) => !s.over).reduce((a, b) => (a.at <= b.at ? a : b)); store.seen.splice(store.seen.indexOf(l), 1); }
    saveSoon();
    return true;
  }

  // ---------------- หน้าแอดมิน ----------------
  const PAGE_ID = "notes";
  const can = (p) => { const a = api("sixski-admin", "can"); try { return !!(a && a.can(p, "needsCfg")); } catch { return false; } };
  const findSeen = (id) => store.seen.find((s) => core.seenRule(s).id === id);
  const defOf = (id) => core.RULES.find((r) => r.id === id) || (findSeen(id) ? core.seenRule(findSeen(id)) : null);
  function state() {
    const list = core.merged({ over: store.over, seen: [] }).map((r) => ({ id: r.id, sys: r.sys, name: r.name, fresh: false, cur: core.cleanOver(r, defOf(r.id)), def: core.cleanOver({}, defOf(r.id)) }));
    for (const s of store.seen) { const d = core.seenRule(s); list.push({ id: d.id, sys: d.sys, name: d.name, sample: s.text, fresh: !s.over, cur: core.cleanOver(s.over, d), def: core.cleanOver({}, d) }); }
    return { version, list, fx: core.FX.map((f) => ({ ...f, on: store.fx[f.id] !== false })), err: lastErr };
  }
  function done(msg) { const e = saveNow(); pushAll(); refresh(); return e ? { error: `บันทึกไฟล์ไม่ได้: ${e}` } : msg; }
  function refresh() { const a = api("sixski-admin", "refreshPage"); if (a) { try { a.refreshPage(PAGE_ID); } catch { /* เมนูปิดอยู่ */ } } }
  const ACTS = {
    save(p, d) {
      const id = String(d.id || ""), def = defOf(id); if (!def) return { error: "ไม่พบแจ้งเตือนนี้แล้ว" };
      const o = core.cleanOver(d.v, def), s = findSeen(id);
      if (s) s.over = o; else if (JSON.stringify(o) === JSON.stringify(core.cleanOver({}, def))) delete store.over[id]; else store.over[id] = o;
      console.log(`[${res}] notification "${id}" changed by ${nameOf(p)}`);
      return done("บันทึกแล้ว มีผลกับทุกคนทันที");
    },
    toggle(p, d) {
      const id = String(d.id || ""), on = d.on === true, f = core.FX.find((x) => x.id === id);
      if (d.fx) { if (!f || f.must) return { error: "อันนี้ปิดไม่ได้" }; if (on) delete store.fx[id]; else store.fx[id] = false; return done(on ? "เปิดแล้ว" : "ปิดแล้ว"); }
      const def = defOf(id); if (!def) return { error: "ไม่พบแจ้งเตือนนี้แล้ว" };
      const s = findSeen(id); r = ACTS.save(p, { id, v: { ...((s ? s.over : store.over[id]) || {}), on } }); return r && r.error ? r : on ? "เปิดแล้ว" : "ปิดแล้ว";
    },
    forget(p, d) { const s = findSeen(String(d.id || "")); if (!s) return null; store.seen.splice(store.seen.indexOf(s), 1); return done("เอาออกแล้ว ถ้าขึ้นอีกจะกลับมาอยู่ในรายการ"); },
    try(p, d) {
      const def = defOf(String(d.id || "")); if (!def) return { error: "ไม่พบแจ้งเตือนนี้แล้ว" };
      const vars = {}; for (const [k, v] of Object.entries(d.vars && typeof d.vars === "object" ? d.vars : {}).slice(0, 8)) vars[String(k).slice(0, 20)] = String(v).slice(0, 160);
      send(p, "sxhud:noteTry", { rule: { ...def, re: undefined, ...core.cleanOver(d.v, def) }, vars, qty: Number(d.qty) || undefined });
      return null;
    },
  };
  function register() {
    const a = api("sixski-admin", "registerPage"); if (!a) return false;
    try {
      return a.registerPage({ id: PAGE_ID, name: "แจ้งเตือน", resource: res, script: `/${res}/ui/admin-notes.js?v=${version}`, style: `/${res}/ui/admin-notes.css?v=${version}`, show: can, state,
        act(p, type, d) { const fn = Object.prototype.hasOwnProperty.call(ACTS, type) ? ACTS[type] : null; if (!fn) return null; if (!can(p)) return { error: "คุณไม่มีสิทธิ์ตั้งค่าแจ้งเตือน" }; return fn(p, d || {}); } });
    } catch (e) { console.error(`[${res}] register admin page failed: ${e.message}`); return false; }
  }
  function unregister() { const a = api("sixski-admin", "unregisterPage"); if (a) { try { a.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } } }
  return { push, pushAll, seen, state, act: (p, t, d) => ACTS[t](p, d), register, unregister, saveNow, forgetPlayer: (id) => rate.delete(id), store: () => store,
    check: () => `Notifications: ${core.RULES.length} known, ${Object.keys(store.over).length} changed by admin, ${store.seen.filter((s) => !s.over).length} new - file ${lastErr ? `FAIL ${lastErr}` : fs.existsSync(file) ? "OK" : "not saved yet"}` };
}
module.exports = { createNotes };
