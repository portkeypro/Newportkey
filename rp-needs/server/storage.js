'use strict';
// rp-needs v1.0.0 — บันทึกค่าลงไฟล์ JSON แบบปลอดภัย (เขียนไฟล์ชั่วคราวแล้วค่อยเปลี่ยนชื่อ)
// ArcaneMP เอา key/value storage ออกตั้งแต่ 1.3.0 จึงเก็บเป็นไฟล์เองแบบนี้

const fs = require('fs');
const path = require('path');

function createStorage(file) {
  const full = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
  let data = {};

  function load() {
    try {
      if (fs.existsSync(full)) data = JSON.parse(fs.readFileSync(full, 'utf8')) || {};
    } catch (e) {
      const bad = full + '.broken-' + Date.now();
      try { fs.renameSync(full, bad); } catch (_) { /* ignore */ }
      console.warn('[rp-needs] ไฟล์ข้อมูลเสีย ย้ายไปไว้ที่', bad);
      data = {};
    }
    return data;
  }

  function save() {
    fs.mkdirSync(path.dirname(full), { recursive: true });
    const tmp = full + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    if (fs.existsSync(full)) fs.copyFileSync(full, full + '.bak');
    fs.renameSync(tmp, full);
  }

  return {
    load,
    save,
    get: (key) => data[key],
    set: (key, value) => { data[key] = value; },
    file: full
  };
}

module.exports = { createStorage };
