'use strict';
// rp-needs v1.0.0 — จุดเดียวที่เรียก API ฝั่งเซิร์ฟเวอร์ของ ArcaneMP
//
// [ยืนยันแล้ว]  = ตรงกับตัวอย่างบน arcane.mp/scripting
// [ต้องตรวจ]  = ยังเปิดเอกสาร API เต็มไม่ได้ ให้เทียบกับไฟล์ hogwartsmp-server.d.ts
//                ของเวอร์ชันเซิร์ฟเวอร์คุณ แล้วแก้เฉพาะในไฟล์นี้ไฟล์เดียว

const g = globalThis;
const warned = new Set();
function missing(what) {
  if (warned.has(what)) return;
  warned.add(what);
  console.warn('[rp-needs] ไม่พบ API: ' + what + ' — ดู server/bridge.js');
}

const bridge = {
  /** [ยืนยันแล้ว] ผู้เล่นเข้าเซิร์ฟ */
  onJoin(fn) {
    g.Events.on('playerConnect', fn);
  },

  /** [ต้องตรวจ] ชื่ออีเวนต์ตอนผู้เล่นออก */
  onLeave(fn) {
    g.Events.on('playerDisconnect', fn);
  },

  /** v1.9.1 resource นี้กำลังปิด (restart / stop) */
  onStop(fn) {
    g.Events.on('resourceStop', (name) => { if (name === 'rp-needs') fn(); });
  },

  /** v1.5.0: ส่งข้อความหาผู้เล่นคนเดียว → ขึ้นเป็นแจ้งเตือนบนจอ (แชตของ ArcaneMP อ่านภาษาไทยไม่ได้ ขึ้นเป็น ����) */
  chat(player, msg) {
    try { bridge.toClient(player, 'rp-needs:notice', { msg: String(msg) }); }
    catch (e) { try { player.sendChat(msg); } catch (_) { /* ออกไปแล้ว */ } }
  },

  /** [ต้องตรวจ] ชื่อที่แสดง */
  name(player) {
    return player.nickname ?? player.name ?? String(bridge.key(player));
  },

  /** [ต้องตรวจ] รหัสถาวรของผู้เล่น (ใช้เป็น key ตอนบันทึก) — ควรเป็น accountId ไม่ใช่ id ชั่วคราว */
  key(player) {
    return String(player.accountId ?? player.id ?? player.nickname);
  },

  /** v1.9.0 ตำแหน่งตอนนี้ (ซม.) · อ่านไม่ได้ = null */
  pos(player) {
    try {
      const l = typeof player.location === 'function' ? player.location() : null;
      return l && [l.x, l.y, l.z].every(Number.isFinite) ? { x: l.x, y: l.y, z: l.z, area: String(l.areaId || '') } : null;
    } catch (e) { return null; }
  },

  /** [ต้องตรวจ] ผู้เล่นทั้งหมดที่ออนไลน์ */
  all() {
    if (g.PlayerManager && typeof g.PlayerManager.getAll === 'function') return g.PlayerManager.getAll();
    missing('PlayerManager.getAll');
    return [];
  },

  /** [ต้องตรวจ] ส่งอีเวนต์จากเซิร์ฟเวอร์ไปหา client ของผู้เล่นคนเดียว */
  toClient(player, event, data) {
    // ArcaneMP player.emit รับได้แค่ String — แปลงออบเจ็กต์เป็น JSON ก่อนส่ง (HUD แปลงกลับให้เอง)
    if (typeof data !== 'string') data = JSON.stringify(data);
    if (typeof player.emit === 'function') return player.emit(event, data);
    if (g.Events && typeof g.Events.emitClient === 'function') return g.Events.emitClient(player, event, data);
    missing('ส่งอีเวนต์ไป client (player.emit / Events.emitClient)');
  },

  /** [ต้องตรวจ] รับคำสั่งแชท เช่น "/needs" — fn(player, cmd, args) */
  onCommand(fn) {
    g.Events.on('playerChat', (player, text) => {
      if (typeof text !== 'string' || text[0] !== '/') return;
      const [cmd, ...args] = text.slice(1).trim().split(/\s+/);
      fn(player, (cmd || '').toLowerCase(), args);
    });
  },

  /** [ต้องตรวจ] ทำให้เดินช้าลงเมื่อค่าวิกฤต (ถ้ายังไม่มี API จะข้ามไปเฉย ๆ) */
  setSlow(player, on) {
    if (typeof player.setMoveSpeedMultiplier === 'function') return player.setMoveSpeedMultiplier(on ? 0.6 : 1);
    missing('ปรับความเร็วเดิน');
  },

  /** [ต้องตรวจ] หมดสติ → ย้ายไปห้องพยาบาล (ตั้งพิกัดใน config.json → faint.infirmary) */
  faint(player, infirmary) {
    if (infirmary && typeof player.setPosition === 'function') {
      return player.setPosition(infirmary.x, infirmary.y, infirmary.z);
    }
    if (infirmary) missing('ย้ายตำแหน่งผู้เล่น (setPosition)');
  }
};

module.exports = bridge;
