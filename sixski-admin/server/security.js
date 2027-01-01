// v1.10.0 ความปลอดภัย: ส่ง log ไป Discord (webhook) + ตัวเฝ้าระวังโกงกลาง
// - ตั้งค่าเก็บใน data/sixski-admin/security.json (URL webhook เป็นความลับ ไม่ขึ้น git)
// - Discord: รวมข้อความทุก 2 วินาที ส่งครั้งละไม่เกิน 1900 ตัวอักษร · โดนจำกัด (429) รอแล้วส่งใหม่ · ส่งไม่ได้เขียน console
// - เฝ้าระวัง: resource อื่นแจ้งด้วย api.report(player, what, opts) · นับคะแนนในช่วงเวลา · ถึงเกณฑ์ = เตะ / แบน (ถ้าเปิด)
"use strict";
const fs = require("fs");
const path = require("path");

const EVENTS = {
  ban: "แบน / ปลดแบน",
  kick: "เตะ",
  banTry: "คนโดนแบนพยายามเข้า",
  cheat: "แจ้งเตือนโกง",
  give: "แอดมินให้ไอเทม / เงิน",
  rank: "เปลี่ยนยศ",
  admin: "คำสั่งแอดมินอื่น ๆ (เติมเลือด วาร์ป เวลา ฯลฯ)",
  join: "ผู้เล่นเข้า / ออก",
};
const DEFAULT_ON = { ban: true, kick: true, banTry: true, cheat: true, give: true, rank: true, admin: false, join: false };
const DEFAULT_WATCH = { on: true, windowMin: 10, kickAt: 6, banAt: 0 };
const URL_RE = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{5,30}\/[\w-]{20,200}$/;

const clampInt = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

function cleanSettings(s) {
  s = s && typeof s === "object" ? s : {};
  const d = s.discord && typeof s.discord === "object" ? s.discord : {};
  const on = {};
  for (const k of Object.keys(EVENTS)) on[k] = typeof (d.on || {})[k] === "boolean" ? d.on[k] : DEFAULT_ON[k];
  const w = s.watch && typeof s.watch === "object" ? s.watch : {};
  return {
    discord: { url: URL_RE.test(String(d.url || "")) ? String(d.url) : "", on },
    watch: {
      on: typeof w.on === "boolean" ? w.on : DEFAULT_WATCH.on,
      windowMin: clampInt(w.windowMin, 1, 1440, DEFAULT_WATCH.windowMin),
      kickAt: clampInt(w.kickAt, 0, 1000, DEFAULT_WATCH.kickAt),
      banAt: clampInt(w.banAt, 0, 1000, DEFAULT_WATCH.banAt),
    },
  };
}
const maskUrl = (u) => { const m = /\/webhooks\/(\d+)\/([\w-]+)$/.exec(u || ""); return m ? `…/webhooks/${m[1].slice(0, 4)}…/${m[2].slice(0, 4)}…` : ""; };
// ข้อความจากผู้เล่น (ชื่อ เหตุผล) อาจมี @everyone หรือ markdown: ตัดให้ไม่ทำงานใน Discord
const safe = (t) => String(t == null ? "" : t).replace(/@/g, "@\u200b").replace(/[`*_~|>]/g, (c) => "\\" + c).slice(0, 400);

function createSecurity(opts) {
  const { dataDir, res, log = console.log, err = console.error, fetchFn, now = () => Date.now(), timers = { setTimeout, clearTimeout } } = opts;
  const FILE = path.join(dataDir, "security.json");
  let st = cleanSettings(null);
  try { if (fs.existsSync(FILE)) st = cleanSettings(JSON.parse(fs.readFileSync(FILE, "utf8"))); }
  catch (e) {
    err(`[${res}] security.json is broken (${e.message}) - renamed to security.json.bad, using defaults`);
    try { fs.renameSync(FILE, FILE + ".bad"); } catch { /* ไม่เป็นไร */ }
  }
  function save() {
    try { fs.mkdirSync(dataDir, { recursive: true }); const tmp = FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(st, null, 2)); fs.renameSync(tmp, FILE); return null; }
    catch (e) { err(`[${res}] save security.json failed: ${e.message}`); return e.message; }
  }

  // ---------------- Discord ----------------
  const queue = [];
  let timer = null, waitUntil = 0, sending = false;
  const stat = { ok: 0, fail: 0, lastOk: 0, lastErr: "", lastErrAt: 0, dropped: 0 };
  const doFetch = () => fetchFn || (typeof fetch === "function" ? fetch : null);
  async function post(content) {
    const f = doFetch();
    if (!f) throw new Error("fetch is not available on this server (Node 18+ needed)");
    const r = await f(st.discord.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }) });
    if (r.status === 429) {
      let after = 5;
      try { const j = await r.json(); after = Number(j.retry_after) || after; } catch { /* ไม่เป็นไร */ }
      const e = new Error(`rate limited, retry in ${after}s`); e.retry = after * 1000; throw e;
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}${r.status === 404 ? " (webhook deleted? make a new one)" : r.status === 401 ? " (bad webhook URL)" : ""}`);
  }
  function arm(ms) { if (!timer) timer = timers.setTimeout(() => { timer = null; flush(); }, ms); }
  async function flush() {
    if (sending || !queue.length || !st.discord.url) return;
    if (now() < waitUntil) return arm(waitUntil - now());
    let content = "";
    while (queue.length && (content.length + queue[0].length + 1) <= 1900) content += (content ? "\n" : "") + queue.shift();
    if (!content) content = queue.shift().slice(0, 1900);
    sending = true;
    try { await post(content); stat.ok++; stat.lastOk = now(); }
    catch (e) {
      stat.fail++; stat.lastErr = e.message; stat.lastErrAt = now();
      if (e.retry) { waitUntil = now() + e.retry; queue.unshift(content); }
      err(`[${res}] discord send failed: ${e.message}`);
    } finally { sending = false; }
    if (queue.length) arm(Math.max(1200, waitUntil - now()));
  }
  const stamp = () => { const d = new Date(now() + 7 * 3600e3); return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
  function discord(kind, text) {
    if (!st.discord.url || !st.discord.on[kind]) return false;
    if (queue.length >= 200) { stat.dropped++; queue.shift(); }
    queue.push(`\`${stamp()}\` ${String(text).slice(0, 1800)}`);
    arm(2000);
    return true;
  }
  async function test(by) {
    if (!st.discord.url) return { ok: false, error: "ยังไม่ได้ใส่ URL ของ Webhook" };
    try { await post(`✅ ทดสอบจากเซิร์ฟ ${safe(res)} โดย ${safe(by)} · ส่ง log มาที่ห้องนี้ได้แล้ว`); stat.ok++; stat.lastOk = now(); return { ok: true }; }
    catch (e) { stat.fail++; stat.lastErr = e.message; stat.lastErrAt = now(); err(`[${res}] discord test failed: ${e.message}`); return { ok: false, error: e.message }; }
  }

  // ---------------- เฝ้าระวัง ----------------
  const marks = new Map(); // key ผู้เล่น -> [{ t, pts, what }]
  const rates = new Map(); // key|ชื่อ -> [เวลา]
  let actions = { kick: null, ban: null, keyOf: null, nameOf: null, exempt: null };
  const keyOf = (p) => { try { return actions.keyOf ? actions.keyOf(p) : String(p.accountId || p.id); } catch { return "?"; } };
  const nameOf = (p) => { try { return actions.nameOf ? actions.nameOf(p) : String(p.nickname || p.id); } catch { return "?"; } };
  const recent = (k) => { const cut = now() - st.watch.windowMin * 60e3; const a = (marks.get(k) || []).filter((m) => m.t >= cut); marks.set(k, a); return a; };
  // what = ข้อความสั้น ๆ ว่าทำอะไร · opts: { res, pts (1-10, ค่าเริ่ม 1), detail }
  function report(player, what, o) {
    o = o || {};
    if (!st.watch.on || !player) return { score: 0, action: "off" };
    const k = keyOf(player), pts = clampInt(o.pts, 1, 10, 1);
    const a = recent(k);
    a.push({ t: now(), pts, what: String(what).slice(0, 120) });
    if (a.length > 200) a.splice(0, a.length - 200);
    const score = a.reduce((s, m) => s + m.pts, 0);
    const src = o.res ? `${o.res}: ` : "";
    const detail = o.detail ? ` (${String(o.detail).slice(0, 200)})` : "";
    err(`[${res}] WATCH ${nameOf(player)} [${k}] ${src}${what}${detail} - score ${score}/${st.watch.windowMin}min`);
    let exempt = false;
    try { exempt = !!(actions.exempt && actions.exempt(player)); } catch { /* ไม่เป็นไร */ }
    let action = "logged";
    if (!exempt && st.watch.banAt > 0 && score >= st.watch.banAt && actions.ban) { action = "ban"; }
    else if (!exempt && st.watch.kickAt > 0 && score >= st.watch.kickAt && actions.kick) { action = "kick"; }
    discord("cheat", `⚠️ **${safe(nameOf(player))}** ${safe(src + what)}${safe(detail)} · คะแนน ${score}${exempt ? " · แอดมิน (ไม่เตะ)" : ""}${action === "kick" ? " · 👢 **เตะออกแล้ว**" : action === "ban" ? " · 🚫 **แบนแล้ว**" : ""}`);
    try { if (actions.report) actions.report(player, { what: String(what).slice(0, 120), detail: `${src}${o.detail ? String(o.detail).slice(0, 200) : ""}`.replace(/: $/, ""), score, action }); } catch { /* ไม่เป็นไร */ }
    if (action === "ban") { try { actions.ban(player, `ระบบเฝ้าระวัง: ${what}`); } catch (e) { err(`[${res}] watch ban failed: ${e.message}`); } marks.delete(k); }
    else if (action === "kick") { try { actions.kick(player, "ระบบเฝ้าระวัง: ตรวจพบการทำงานผิดปกติ"); } catch (e) { err(`[${res}] watch kick failed: ${e.message}`); } marks.delete(k); }
    return { score, action };
  }
  // จำกัดความถี่: เกิน max ครั้งใน perMs = แจ้งเฝ้าระวัง (1 ครั้งต่อช่วง) แล้วคืน false ให้คนเรียกไม่ทำต่อ
  function rate(player, name, max, perMs, o) {
    const k = `${keyOf(player)}|${name}`, t = now();
    const a = (rates.get(k) || []).filter((x) => x > t - perMs);
    a.push(t); rates.set(k, a);
    if (a.length <= max) return true;
    if (a.length === max + 1) report(player, `ส่ง "${name}" ถี่ผิดปกติ (เกิน ${max} ครั้งใน ${Math.round(perMs / 1000)} วินาที)`, { pts: 1, ...(o || {}) });
    return false;
  }
  function forget(player) { const k = keyOf(player); marks.delete(k); for (const r of rates.keys()) if (r.startsWith(k + "|")) rates.delete(r); }
  function scoreOf(player) { return recent(keyOf(player)).reduce((s, m) => s + m.pts, 0); }

  return {
    EVENTS, safe, maskUrl,
    setActions(a) { actions = { ...actions, ...a }; },
    get: () => st,
    view: () => ({ discord: { set: !!st.discord.url, url: maskUrl(st.discord.url), on: { ...st.discord.on }, events: EVENTS, stat: { ...stat, queued: queue.length } }, watch: { ...st.watch } }),
    setUrl(u) {
      u = String(u || "").trim();
      if (u && !URL_RE.test(u)) return { ok: false, error: "URL ไม่ใช่ Webhook ของ Discord (ต้องขึ้นต้น https://discord.com/api/webhooks/)" };
      st.discord.url = u; const e = save(); return e ? { ok: false, error: "บันทึกไฟล์ไม่ได้: " + e } : { ok: true };
    },
    setOn(kind, on) { if (!EVENTS[kind]) return { ok: false, error: "ไม่มีหัวข้อนี้" }; st.discord.on[kind] = !!on; const e = save(); return e ? { ok: false, error: "บันทึกไฟล์ไม่ได้: " + e } : { ok: true }; },
    setWatch(patch) { st = cleanSettings({ ...st, watch: { ...st.watch, ...(patch || {}) } }); const e = save(); return e ? { ok: false, error: "บันทึกไฟล์ไม่ได้: " + e } : { ok: true }; },
    discord, test, flush, report, rate, forget, scoreOf,
  };
}
module.exports = { createSecurity, cleanSettings, EVENTS, URL_RE, safe, maskUrl };
