'use strict';
// rp-needs v1.3.0 — จุดเริ่มของ resource ฝั่งเซิร์ฟเวอร์

const path = require('path');
const fs = require('fs');
const { start } = require('./needs-server.js');
const { createStorage } = require('./storage.js');
const bridge = require('./bridge.js');

const CFG_FILE = path.join(__dirname, '..', 'config.json');
const cfg = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8'));
// v1.6.0: config.json บนเซิร์ฟไม่ถูกทับตอนอัปเดต (update-all 0.3.2) · เลขเวอร์ชันให้มาจาก package.json
try { cfg.version = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version || cfg.version; } catch (e) { console.warn('[rp-needs] read package.json failed:', e.message); }

// v1.3.0: บันทึกค่าที่แก้จากเมนูแอดมินกลับลง config.json (เขียนไฟล์ชั่วคราวก่อนแล้วค่อยแทน กันไฟล์พัง)
function saveCfg() {
  const tmp = CFG_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
  fs.renameSync(tmp, CFG_FILE);
}

start({ bridge, cfg, storage: createStorage(cfg.dataFile), saveCfg });

// รับรายงานจาก client (ใช้หาชื่อ API ที่ถูกต้องสำหรับ HUD) — ดูใน console เซิร์ฟ
try {
  globalThis.Events.on('rp-needs:probe', (...args) => {
    const text = args.find((a) => typeof a === 'string') || JSON.stringify(args.slice(1));
    console.log('[rp-needs] CLIENT PROBE from ' + (args[0] && args[0].nickname ? args[0].nickname : '?') + ': ' + text);
  });
} catch (e) { console.warn('[rp-needs] cannot listen for client probe:', e.message); }
