"use strict";
// sixski-admin v1.11.0 — 💾 บันทึก / ↩ คืนค่า ตั้งค่าทุกระบบ (เฉพาะ Head_Admin)
// เก็บเฉพาะไฟล์ "ตั้งค่า" ของแต่ละระบบใน data\ (ไม่เก็บข้อมูลผู้เล่น เช่น กระเป๋า ตัวละคร ต้นไม้ที่ปลูก)
// ที่เก็บ: data\sixski-admin\snapshots\<id>\<resource>\<file> + meta.json · เก็บ 10 ชุดล่าสุด
const fs = require("fs");
const path = require("path");

// resource -> ไฟล์ตั้งค่า (ไฟล์ที่ไม่มีอยู่จะข้ามไปเอง)
const FILES = {
  "sixski-admin": ["config.json", "menu.json", "ranks.json", "settings.json"],
  "sixski-hud": ["config.json"],
  "sixski-dungeon": ["dungeons.json", "places.json", "settings.json"],
  "sixski-pets": ["farm.json", "settings.json"],
  "rp-needs": ["settings.json"],
  "Portkey_Bag": ["items.json", "images.json", "settings.json", "shops.json"],
  "Portkey_Shop": ["shops.json", "settings.json"],
  "Portkey_Dormitory": ["config.json", "outfits.json", "houseOutfits.json", "gear-hidden.json", "outfit-starter.json", "questions.json"],
  "Portkey_Effects": ["sets.json"],
  "Portkey_Emote": ["emotes.json", "settings.json"],
  "Portkey_Farm": ["points.json", "pottables.json", "settings.json", "templates.json", "types.json"],
  "Portkey_Fishing": ["config.json"],
  "Portkey_Letter": ["settings.json"],
  "Portkey_Mounts": ["zones.json"],
  "Portkey_Potion": ["config.json"],
  "Portkey_Props": ["catalog-flags.json", "level-edits.json", "props.json", "rites.json", "seats.json", "settings.json"],
  "Portkey_Skills": ["config.json"],
  "Portkey_creator": ["settings.json", "hmp-spawn.json"],
  "Portkey_studenid": ["settings.json"],
};

const ID_RE = /^\d{8}-\d{6}-\d{3}$/;
const pad = (n, w = 2) => String(n).padStart(w, "0");
function makeId(d) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${pad(d.getMilliseconds(), 3)}`;
}

function createSnapshots({ dataRoot, keep = 10, now = () => new Date(), files = FILES, err = (m) => console.error(m) }) {
  const dir = path.join(dataRoot, "sixski-admin", "snapshots");
  const readMeta = (id) => { try { return JSON.parse(fs.readFileSync(path.join(dir, id, "meta.json"), "utf8")); } catch { return null; } };

  function list() {
    let ids = [];
    try { ids = fs.readdirSync(dir).filter((n) => ID_RE.test(n)); } catch { return []; }
    return ids.sort().reverse().map((id) => {
      const m = readMeta(id);
      return m ? { id, at: m.at, by: m.by, label: m.label || "", count: m.count || 0, res: m.res || [] } : null;
    }).filter(Boolean);
  }

  function prune() {
    const all = list();
    for (const s of all.slice(keep)) {
      try { fs.rmSync(path.join(dir, s.id), { recursive: true, force: true }); } catch (e) { err(`[sixski-admin] snapshot prune ${s.id} failed: ${e.message}`); }
    }
  }

  // อ่านไฟล์ตั้งค่าทั้งหมดตอนนี้ -> [{res, file, buf}]
  function collect() {
    const out = [];
    for (const [res, names] of Object.entries(files)) {
      for (const file of names) {
        const p = path.join(dataRoot, res, file);
        try { if (fs.statSync(p).isFile()) out.push({ res, file, buf: fs.readFileSync(p) }); } catch { /* ไม่มีไฟล์นี้ = ข้าม */ }
      }
    }
    return out;
  }

  function write(items, by, label) {
    const d = now();
    let id = makeId(d);
    while (fs.existsSync(path.join(dir, id))) { d.setMilliseconds(d.getMilliseconds() + 1); id = makeId(d); }
    const tmp = path.join(dir, `.${id}.tmp`);
    fs.mkdirSync(tmp, { recursive: true });
    try {
      for (const it of items) {
        fs.mkdirSync(path.join(tmp, it.res), { recursive: true });
        fs.writeFileSync(path.join(tmp, it.res, it.file), it.buf);
      }
      const res = [...new Set(items.map((i) => i.res))];
      const meta = { at: d.toISOString(), by: String(by || "console").slice(0, 40), label: String(label || "").replace(/[<>]/g, "").trim().slice(0, 40), count: items.length, res, files: items.map((i) => `${i.res}/${i.file}`) };
      fs.writeFileSync(path.join(tmp, "meta.json"), JSON.stringify(meta, null, 2));
      fs.renameSync(tmp, path.join(dir, id));
      prune();
      return { id, ...meta };
    } catch (e) {
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* ไม่เป็นไร */ }
      throw e;
    }
  }

  function save(by, label) {
    const items = collect();
    if (!items.length) throw new Error("ไม่พบไฟล์ตั้งค่าใน data");
    return write(items, by, label);
  }

  // คืนค่า: อ่านชุดที่เลือกก่อน -> บันทึกค่าปัจจุบันเป็นชุด "ก่อนคืนค่า" -> เขียนทับ
  function restore(id, by) {
    id = String(id || "");
    if (!ID_RE.test(id)) throw new Error("ไม่พบชุดที่เลือก");
    const meta = readMeta(id);
    if (!meta) throw new Error("ไม่พบชุดที่เลือก");
    const src = path.join(dir, id);
    const items = [];
    for (const [res, names] of Object.entries(files)) {
      for (const file of names) {
        const p = path.join(src, res, file);
        try { if (fs.statSync(p).isFile()) items.push({ res, file, buf: fs.readFileSync(p) }); } catch { /* ชุดนี้ไม่มีไฟล์นี้ */ }
      }
    }
    if (!items.length) throw new Error("ชุดนี้ไม่มีไฟล์");
    let backup = null;
    const cur = collect();
    if (cur.length) backup = write(cur, by, `ก่อนคืนค่า ${meta.label || id}`);
    const failed = [];
    for (const it of items) {
      const p = path.join(dataRoot, it.res, it.file);
      try {
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p + ".tmp", it.buf);
        fs.renameSync(p + ".tmp", p);
      } catch (e) { failed.push(`${it.res}/${it.file}`); err(`[sixski-admin] restore ${it.res}/${it.file} failed: ${e.message}`); }
    }
    const res = [...new Set(items.map((i) => i.res))];
    // v1.11.9 ระบบที่ยังเปิดอยู่จำค่าเก่าไว้ในหน่วยความจำ และบางระบบเขียนทุกไฟล์ตอนปิด (เช่น Portkey_Farm, Portkey_Bag)
    // = restart แล้วไฟล์ที่คืนมาถูกเขียนทับด้วยค่าเก่า · จำไว้ว่ารอ: ตอนระบบนั้นปิด เขียนไฟล์ชุดนี้ซ้ำหลังมันเขียนเสร็จ
    for (const r of res) pending[r] = { id, at: now().toISOString(), written: false };
    savePending();
    return { id, meta, res, count: items.length - failed.length, failed, backup: backup && backup.id };
  }

  // ---------- v1.11.9 รอคืนค่า: เขียนซ้ำหลังระบบปิด ----------
  const pendFile = path.join(dir, "pending.json");
  const pending = (() => { try { const p = JSON.parse(fs.readFileSync(pendFile, "utf8")); return p && typeof p === "object" ? p : {}; } catch { return {}; } })();
  function savePending() {
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(pendFile, JSON.stringify(pending, null, 2)); } catch (e) { err(`[sixski-admin] save pending restore failed: ${e.message}`); }
  }
  // เขียนไฟล์ของระบบนี้จากชุดที่รออยู่ -> { count, failed }
  function rewrite(res) {
    const p = pending[res]; if (!p) return null;
    const failed = []; let count = 0;
    for (const file of files[res] || []) {
      const from = path.join(dir, p.id, res, file);
      let buf; try { buf = fs.readFileSync(from); } catch { continue; }   // ชุดนี้ไม่มีไฟล์นี้
      const to = path.join(dataRoot, res, file);
      try { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to + ".tmp", buf); fs.renameSync(to + ".tmp", to); count++; }
      catch (e) { failed.push(`${res}/${file}`); err(`[sixski-admin] restore ${res}/${file} failed: ${e.message}`); }
    }
    return { count, failed };
  }
  const isPending = (res) => !!pending[res];
  // ระบบปิดแล้ว (เรียกหลังมันเขียนไฟล์ตอนปิดเสร็จ)
  function afterStop(res) {
    if (!pending[res]) return null;
    const r = rewrite(res);
    if (!pending[res]) return r;
    pending[res].written = !r.failed.length; savePending();
    return r;
  }
  // ระบบเปิดใหม่ -> { done: true } ครบ · { done: false } เปิดก่อนเขียนเสร็จ (restart เร็วเกิน) = ยังโหลดค่าเก่า ต้อง stop / start อีกรอบ
  function onStart(res) {
    const p = pending[res]; if (!p) return null;
    if (p.written) { delete pending[res]; savePending(); return { done: true, id: p.id }; }
    rewrite(res);
    return { done: false, id: p.id };
  }
  const pendingList = () => Object.keys(pending).map((res) => ({ res, id: pending[res].id, written: !!pending[res].written }));
  function cancelPending() { for (const k of Object.keys(pending)) delete pending[k]; savePending(); }

  return { list, save, restore, dir, files, isPending, afterStop, onStart, pendingList, cancelPending };
}

module.exports = { createSnapshots, FILES };
