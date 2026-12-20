'use strict';
// rp-needs v1.7.0 — จุดเริ่มของ resource ฝั่งเซิร์ฟเวอร์

const path = require('path');
const fs = require('fs');
const { start } = require('./needs-server.js');
const { createStorage } = require('./storage.js');
const settings = require('./settings.js');
const bridge = require('./bridge.js');

const CFG_FILE = path.join(__dirname, '..', 'config.json');
const cfg = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8'));
// v1.6.0: config.json บนเซิร์ฟไม่ถูกทับตอนอัปเดต (update-all 0.3.2) · เลขเวอร์ชันให้มาจาก package.json
try { cfg.version = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version || cfg.version; } catch (e) { console.warn('[rp-needs] read package.json failed:', e.message); }

// v1.7.0: ค่าที่แอดมินตั้งในเกม เก็บที่ data/rp-needs/settings.json (ข้างไฟล์ผู้เล่น) ไม่โดนอัปเดตทับ
const store = settings.createSettings(path.join(path.dirname(cfg.dataFile), 'settings.json'));
const used = settings.apply(cfg, store.load());
console.log('[rp-needs] admin settings: ' + store.file + (used.length ? ' (loaded: ' + used.join(', ') + ')' : ' (none yet, using config.json)'));

// บันทึกค่าที่แก้จากเมนูแอดมิน: settings.json ต้องสำเร็จ (ไม่สำเร็จ = แจ้งแอดมิน) · config.json เขียนตามด้วยถ้าเขียนได้
function saveCfg() {
  try { store.save(cfg); }
  catch (e) { console.error('[rp-needs] save settings failed: ' + store.file + ' - ' + e.message); throw e; }
  try {
    const tmp = CFG_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
    fs.renameSync(tmp, CFG_FILE);
  } catch (e) { console.warn('[rp-needs] config.json not updated (settings.json is saved): ' + e.message); }
  console.log('[rp-needs] admin settings saved: ' + store.file);
}

start({ bridge, cfg, storage: createStorage(cfg.dataFile), saveCfg });

// รับรายงานจาก client (ใช้หาชื่อ API ที่ถูกต้องสำหรับ HUD) — ดูใน console เซิร์ฟ
try {
  globalThis.Events.on('rp-needs:probe', (...args) => {
    const text = args.find((a) => typeof a === 'string') || JSON.stringify(args.slice(1));
    console.log('[rp-needs] CLIENT PROBE from ' + (args[0] && args[0].nickname ? args[0].nickname : '?') + ': ' + text);
  });
} catch (e) { console.warn('[rp-needs] cannot listen for client probe:', e.message); }
