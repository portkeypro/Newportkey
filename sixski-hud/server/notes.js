// =====================================================================
// แจ้งเตือนกลาง (ฝั่งเซิร์ฟ): ค่าที่แอดมินแก้ · ข้อความใหม่ที่ยังไม่รู้จัก · หน้า "แจ้งเตือน" ในเมนูแอดมิน
// ข้อมูล: data\sixski-hud\notes.json = { over, fx, seen, rs, size } (ความหมายของค่าอยู่ใน ui/note/core.js)
// =====================================================================
const fs = require("fs");

const SEEN_MAX = 80, SEEN_PER_MIN = 12;

function createNotes({ core, file, readJson, writeJson, send, all, res, version, api, nameOf, say }) {
  const clean = (d) => {
    const x = d && typeof d === "object" ? d : {}, over = {}, fx = {}, seen = [], rs = {}, size = {};
    for (const z of core.SIZES) { const v = x.size && core.cleanSize(x.size[z.id]); if (v && v !== z.def) size[z.id] = v; }
    for (const r of core.RS) { const v = x.rs && core.cleanRs(x.rs[r.id], r); if (v) rs[r.id] = v; }
    for (const r of core.RULES) if (x.over && x.over[r.id]) over[r.id] = core.cleanOver(x.over[r.id], r);
    for (const f of core.FX) if (!f.must && x.fx && x.fx[f.id] === false) fx[f.id] = false;
    for (const s of Array.isArray(x.seen) ? x.seen : []) {
      if (!s || typeof s.key !== "string" || !s.key || typeof s.res !== "string" || !core.SYS[s.res]) continue;
      const o = { key: s.key.slice(0, 120), res: s.res, text: String(s.text || s.key).slice(0, 160), ok: ["good", "bad", "warn"].includes(s.ok) ? s.ok : "", at: Number(s.at) || 0 };
      if (s.over) o.over = core.cleanOver(s.over, core.seenRule(o));
      if (!seen.some((y) => y.key === o.key && y.res === o.res)) seen.push(o);
    }
    return { over, fx, seen, rs, size };
  };
  let store = clean(readJson(file, {})), timer = null, lastErr = "";
  function saveNow() {
    if (timer) { clearTimeout(timer); timer = null; }
    try { writeJson(file, store); lastErr = ""; } catch (e) { lastErr = e.message; console.error(`[${res}] save notes failed: ${e.message}`); }
    return lastErr;
  }
  const saveSoon = () => { if (!timer) timer = setTimeout(() => { timer = null; saveNow(); }, 5000); };

  const view = () => ({ over: store.over, fx: store.fx, size: store.size, seen: store.seen.filter((s) => s.over) });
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

  // ---------------- รี / ปิดเซิร์ฟ (Portkey_Status เรียกผ่าน api) ----------------
  const rsText = (id, vars, draft) => { const d = core.rsDef(id); return d ? core.fillRs(draft || store.rs[id] || { text: d.text, st: null }, vars) : { text: "", st: null }; };
  /** kind = "ban" {id, vars} | "flag" {sec, stop, vars} (sec 0 = เก็บธง) | "count" {sec, stop} · cur = ข้อความที่กำลังลองดู {id: ค่า} */
  function restart(p, kind, d, cur, extra) {
    const x = d || {}, k = x.stop ? "off" : "", t = (id) => rsText(id, x.vars, cur && cur[id]).text;
    const body = kind === "ban" ? rsText(x.id, x.vars, cur && cur[x.id]) : kind === "flag" || kind === "count" ? { sec: Number(x.sec) || 0, stop: !!x.stop, head: t(`${k}flag`), sub: x.vars && x.vars["เวลา"] ? t(`${k}flagat`) : "", last: kind === "count" ? 1 : undefined } : null;   // count = 10 วินาทีสุดท้าย ธงสั่น
    if (!body || (kind === "ban" && !body.text)) return false;
    send(p, "sxhud:note", { res: "Portkey_Status", ev: kind === "ban" ? "st:ban" : "st:flag", d: { ...body, ...extra } });
    return true;
  }

  // ---------------- หน้าแอดมิน ----------------
  const PAGE_ID = "notes";
  const can = (p) => { const a = api("sixski-admin", "can"); try { return !!(a && a.can(p, "needsCfg")); } catch { return false; } };
  const findSeen = (id) => store.seen.find((s) => core.seenRule(s).id === id);
  const defOf = (id) => core.RULES.find((r) => r.id === id) || (findSeen(id) ? core.seenRule(findSeen(id)) : null);
  // คลังรูปของกระเป๋า: [path, ชื่อ, 1 = เพิ่มหลังเปิดกระเป๋า (ผู้เล่นยังไม่เห็นจนกว่าจะ ensure)] · กระเป๋าไม่ได้เปิด = null
  function library() {
    const a = api("Portkey_Bag", "images"); if (!a) return null;
    try { return a.images().filter((x) => x && core.cleanImg(x.path)).map((x) => [x.path, String(x.name || x.file || x.path.split("/").pop()).slice(0, 60), x.isNew ? 1 : 0]); } catch { return null; }
  }
  function state() {
    const list = core.merged({ over: store.over, seen: [] }).map((r) => ({ id: r.id, sys: r.sys, name: r.name, fresh: false, cur: core.cleanOver(r, defOf(r.id)), def: core.cleanOver({}, defOf(r.id)) }));
    for (const s of store.seen) { const d = core.seenRule(s); list.push({ id: d.id, sys: d.sys, name: d.name, sample: s.text, fresh: !s.over, cur: core.cleanOver(s.over, d), def: core.cleanOver({}, d) }); }
    return { version, list, lib: library(), sizes: core.SIZES.map((z) => ({ ...z, cur: core.sizeOf(store.size, z.id) })), range: core.SIZE, fx: core.FX.map((f) => ({ ...f, on: store.fx[f.id] !== false })),
      rs: core.RS.map((r) => ({ id: r.id, as: r.as, name: r.name, at: r.at, max: r.max, rich: r.rich, vars: r.vars, def: r.text, cur: store.rs[r.id] || { text: r.text, st: null } })), err: lastErr };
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
      const s = findSeen(id), r = ACTS.save(p, { id, v: { ...((s ? s.over : store.over[id]) || {}), on } }); return r && r.error ? r : on ? "เปิดแล้ว" : "ปิดแล้ว";
    },
    forget(p, d) { const s = findSeen(String(d.id || "")); if (!s) return null; store.seen.splice(store.seen.indexOf(s), 1); return done("เอาออกแล้ว ถ้าขึ้นอีกจะกลับมาอยู่ในรายการ"); },
    try(p, d) {
      const def = defOf(String(d.id || "")); if (!def) return { error: "ไม่พบแจ้งเตือนนี้แล้ว" };
      const vars = {}; for (const [k, v] of Object.entries(d.vars && typeof d.vars === "object" ? d.vars : {}).slice(0, 8)) vars[String(k).slice(0, 20)] = String(v).slice(0, 160);
      send(p, "sxhud:noteTry", { rule: { ...def, re: undefined, ...core.cleanOver(d.v, def) }, vars, qty: Number(d.qty) || undefined });
      return null;
    },
    rsSave(p, d) {
      const r = core.rsDef(String(d.id || "")); if (!r) return { error: "ไม่พบข้อความนี้แล้ว" };
      const v = core.cleanRs(d.v, r); if (!v) return { error: "พิมพ์ข้อความก่อน" };
      if (v.text === r.text && !v.st) delete store.rs[r.id]; else store.rs[r.id] = v;
      console.log(`[${res}] restart text "${r.id}" changed by ${nameOf(p)}`);
      return done("บันทึกแล้ว ใช้กับการรีครั้งต่อไป");
    },
    // ขนาดบนจอ: v = { id: % } เฉพาะอันที่เปลี่ยน
    sizeSave(p, d) {
      const x = d.v && typeof d.v === "object" ? d.v : {}, done1 = [];
      for (const z of core.SIZES) { const v = Object.prototype.hasOwnProperty.call(x, z.id) ? core.cleanSize(x[z.id]) : null; if (!v) continue; if (v === z.def) delete store.size[z.id]; else store.size[z.id] = v; done1.push(`${z.id} ${v}%`); }
      if (!done1.length) return { error: "ไม่มีขนาดที่เปลี่ยน" };
      console.log(`[${res}] notification size changed by ${nameOf(p)}: ${done1.join(", ")}`);
      return done("บันทึกแล้ว ทุกคนเห็นขนาดใหม่ทันที");
    },
    sizeTry(p, d) { const z = core.SIZES.find((y) => y.id === d.id), v = core.cleanSize(d.pct); if (!z || !v) return { error: "ไม่พบแจ้งเตือนนี้แล้ว" }; send(p, "sxhud:noteTry", { size: { id: z.id, pct: v } }); return null; },
    // เห็นคนเดียว ไม่มีการรีเซิร์ฟจริง
    rsTry(p, d) {
      const r = core.rsDef(String(d.id || "")), v = r && core.cleanRs(d.v, r); if (!r) return { error: "ไม่พบข้อความนี้แล้ว" }; if (!v) return { error: "พิมพ์ข้อความก่อน" };
      const cur = { [r.id]: v }, vars = { "เวลา": "06:00", "นาที": "15", "วินาที": "10" }, stop = r.id.startsWith("off");
      if (r.as === "chat") return say(p, core.fillRs(v, vars).text), "ดูตัวอย่างในแชทเกม";
      restart(p, r.as === "ban" ? "ban" : "count", r.as === "ban" ? { id: r.id, vars } : { sec: 12, stop, vars }, cur, { try: 1 });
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
  return { push, pushAll, seen, state, restart, rsText: (id, vars) => rsText(id, vars).text.replace(/\s*\n\s*/g, " "), act: (p, t, d) => ACTS[t](p, d), register, unregister, saveNow, forgetPlayer: (id) => rate.delete(id), store: () => store,
    check: () => `Notifications: ${core.RULES.length} known, ${Object.keys(store.over).length} changed by admin, ${store.seen.filter((s) => !s.over).length} new - file ${lastErr ? `FAIL ${lastErr}` : fs.existsSync(file) ? "OK" : "not saved yet"}` };
}
module.exports = { createNotes };
