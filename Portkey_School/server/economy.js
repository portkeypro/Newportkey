// =====================================================================
// economy.js v1.0.0 — ใส่ค่าปรับสมดุลเศรษฐกิจให้ครั้งเดียว (เหมือนไฟล์ใน Portkey_Shop ต่างแค่มีชื่อ wand เพิ่ม)
// - สำรองค่าเดิมลง data/<resource>/before-economy.json ก่อนแก้เสมอ · สำรองไม่ได้ = ไม่แก้อะไร
// - ใส่แล้วไม่ใส่ซ้ำ แอดมินแก้ในเกมทีหลังได้ ไม่ถูกทับ
// - แชท (อังกฤษ เพราะแชทเกมไม่มีฟอนต์ไทย): /economycheck · /economyundo <name>
// =====================================================================
const fs = require("fs"), path = require("path");
const NAMES = ["bag", "farm", "gnome", "potion", "shop", "treasure", "wand"];

/**
 * o.res, o.name, o.dir   ชื่อ resource · ชื่อที่ใช้กับ /economyundo · โฟลเดอร์ data
 * o.ready()              "" = พร้อม · ข้อความ = ยังรออะไร (ลองใหม่ทุก 5 วินาที)
 * o.before()             ค่าเดิมที่ต้องคืนได้ (เก็บลงไฟล์)
 * o.apply(before)        ใส่ค่าใหม่ + บันทึกลงไฟล์ของระบบ · คืน { notes: [ข้อความ], data }
 * o.undo(before)         คืนค่าเดิม + บันทึก
 * o.on(ชื่อ, fn)          ต่อเหตุการณ์ของเซิร์ฟ (Events.on)
 * o.host()               api ของ sixski-admin (หรือ null)
 */
module.exports = function createEconomy(o) {
  const file = path.join(o.dir, "before-economy.json");
  let rec = null, why = "starting", stuck = false, timer = null;
  const text = (e) => String((e && e.message) || e);
  function write(v) {
    fs.mkdirSync(o.dir, { recursive: true });
    const t = `${file}.tmp`; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file);
  }
  if (fs.existsSync(file)) {
    try { rec = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); if (!rec || !rec.before || !rec.status) throw new Error("not a backup"); }
    catch (e) { rec = null; stuck = true; why = `before-economy.json cannot be read (${text(e)})`; console.error(`[${o.res}] economy: ${why}`); }
  }
  const settled = () => stuck || !!(rec && rec.status !== "applying");
  function run() {
    if (settled()) return;
    let w = ""; try { w = o.ready() || ""; } catch (e) { w = text(e); }
    if (w) { why = w; return; }
    if (!rec) {
      try { const r = { v: 1, at: new Date().toISOString(), status: "applying", before: o.before(), notes: [], data: null }; write(r); rec = r; }
      catch (e) { stuck = true; why = `backup failed, nothing was changed (${text(e)})`; console.error(`[${o.res}] economy: ${why}`); return; }
    }
    try {
      const r = o.apply(rec.before) || {};
      rec.notes = r.notes || []; rec.data = r.data || null; rec.status = "applied"; write(rec);
      console.log(`[${o.res}] economy values applied, old values kept in ${file}`);
    } catch (e) {
      stuck = true; why = `failed (${text(e)}), old values restored`;
      console.error(`[${o.res}] economy: ${e && e.stack}`);
      try { o.undo(rec.before); } catch (x) { why = `failed (${text(e)}) and could not restore (${text(x)})`; console.error(`[${o.res}] economy restore: ${x && x.stack}`); }
      rec.status = "applying"; rec.data = null;
    }
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function start() {
    run(); if (settled() || timer) return;
    timer = setInterval(() => { run(); if (settled()) stop(); }, 5000);
    if (timer && typeof timer.unref === "function") timer.unref();
  }
  /** pending = ยังไม่ได้ใส่ · applied · undone · failed */
  const status = () => (stuck ? "failed" : !rec || rec.status === "applying" ? "pending" : rec.status);
  const view = () => ({ status: status(), data: status() === "applied" ? rec.data : null });
  const say = (p, t) => { try { p.sendChat(`[Economy] ${t}`); } catch { /* ออกไปแล้ว */ } };
  function command(p, message, command0, args) {
    const c = String(command0 || "").toLowerCase(); if (c !== "economycheck" && c !== "economyundo") return;
    const h = (() => { try { return o.host(); } catch { return null; } })();
    if (c === "economycheck") {
      let rank = null; try { rank = h && h.rankOf(p); } catch { rank = null; }
      if (!rank) return;
      const s = status(), when = rec && s !== "pending" ? ` ${String(rec.at).slice(0, 16).replace("T", " ")} UTC` : "";
      say(p, `${o.name}: ${s === "pending" ? `WAITING - ${why}` : s === "failed" ? `NOT CHANGED - ${why}` : s === "undone" ? "OLD VALUES (undone)" : `OK, new values set${when}`}`);
      if (s === "applied") for (const n of rec.notes) say(p, `  ${o.name} - ${n}`);
      return;
    }
    let head = false; try { head = !!(h && h.isHead(p)); } catch { head = false; }
    const a = String((Array.isArray(args) && args.length ? args[0] : String(message || "").trim().split(/\s+/)[1]) || "").toLowerCase();
    if (!NAMES.includes(a)) { if (o.name === "bag" && head) say(p, `Use /economyundo <${NAMES.join(" | ")}>`); return; }
    if (a !== o.name) return;
    if (!head) return say(p, "No permission: only the head admin can undo.");
    if (status() !== "applied") return say(p, `${o.name}: nothing to undo (${status()}).`);
    try { o.undo(rec.before); rec.status = "undone"; write(rec); say(p, `${o.name}: old values are back. Players' money and items did not change.`); }
    catch (e) { console.error(`[${o.res}] economy undo: ${e && e.stack}`); say(p, `${o.name}: undo failed: ${text(e)}`); }
  }
  o.on("chatCommand", command);
  return { start, stop, run, view, status, notes: () => (rec && rec.notes) || [] };
};
