'use strict';
// rp-needs v1.7.0 — ค่าที่แอดมินตั้งจากเมนู (sixski-admin › สถานะตัวละคร)
// เก็บแยกไว้ที่ data/rp-needs/settings.json นอกโฟลเดอร์ resource
// ไฟล์นี้ไม่โดน update-all / git ทับ · ตอนเริ่ม resource จะเอาค่าในไฟล์นี้ทับ config.json

const fs = require('fs');
const path = require('path');

// ช่องที่ตั้งได้จากเมนูแอดมิน (ตรงกับ setConfig ใน needs-server.js)
const KEYS = ['decayPerMinute', 'activity', 'warnAt', 'critAt', 'faint', 'pauseWhileOffline', 'freeConsume', 'items'];

function pick(cfg) {
  const out = {};
  for (const k of KEYS) if (cfg[k] !== undefined) out[k] = JSON.parse(JSON.stringify(cfg[k]));
  return out;
}

// เอาค่าที่บันทึกไว้ทับ cfg · คืนรายชื่อช่องที่ใช้
function apply(cfg, saved) {
  const used = [];
  if (!saved || typeof saved !== 'object') return used;
  for (const k of KEYS) {
    const v = saved[k];
    if (v === undefined) continue;
    if (k === 'decayPerMinute' || k === 'activity' || k === 'faint') {
      if (!v || typeof v !== 'object') continue;
      cfg[k] = { ...(cfg[k] || {}), ...v };
    } else if (k === 'items') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      cfg.items = v;
    } else if (k === 'pauseWhileOffline' || k === 'freeConsume') {
      cfg[k] = !!v;
    } else {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      cfg[k] = n;
    }
    used.push(k);
  }
  return used;
}

function createSettings(file) {
  const full = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
  return {
    file: full,
    // คืน null ถ้ายังไม่มีไฟล์ · ไฟล์เสีย = ย้ายทิ้งแล้วแจ้งใน console (ไม่เงียบ)
    load() {
      if (!fs.existsSync(full)) return null;
      try { return JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '')); }
      catch (e) {
        const bad = full + '.broken-' + Date.now();
        try { fs.renameSync(full, bad); } catch (_) { /* ignore */ }
        console.error('[rp-needs] settings.json is broken (' + e.message + '), moved to ' + bad + ' - using config.json');
        return null;
      }
    },
    save(cfg) {
      fs.mkdirSync(path.dirname(full), { recursive: true });
      const tmp = full + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(pick(cfg), null, 2));
      fs.renameSync(tmp, full);
    },
  };
}

module.exports = { KEYS, pick, apply, createSettings };
