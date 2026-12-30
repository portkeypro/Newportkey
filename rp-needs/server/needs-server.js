'use strict';
// rp-needs v1.6.0 — ระบบหลักฝั่งเซิร์ฟเวอร์: ลดค่าตามเวลา, เตือน, หมดสติ, คำสั่ง, บันทึก, ส่งค่าไป HUD

const core = require('./needs-core.js');

const MSG = {
  warn: { food: 'ท้องคุณเริ่มร้องแล้ว', water: 'คุณเริ่มคอแห้ง', energy: 'คุณเริ่มง่วง' },
  crit: {
    food: 'คุณหิวจนตาลาย รีบหาอะไรกินด่วน!',
    water: 'คุณกระหายน้ำมาก หาน้ำดื่มด่วน!',
    energy: 'คุณง่วงจนแทบยืนไม่ไหว กลับไปพักที่หอพัก!'
  }
};

function start({ bridge, cfg, storage, saveCfg = null, now = () => Date.now(), setIntervalFn = setInterval }) {
  const online = new Map(); // key -> { player, needs, resting, slow, last }
  storage.load();
  cfg.activity = core.cleanActivity(cfg.activity);   // v1.9.0 เซิร์ฟที่มี config.json เดิมอยู่ = ใช้ค่าเริ่มต้น 0.5 / 1 / 1.25

  const isAdmin = (p) => cfg.admins.includes(bridge.key(p)) || cfg.admins.includes(bridge.name(p));
  // hudMode: "hud" = ส่งค่าไป HUD บนจอ (ต้องมี API ฝั่ง client) / "chat" = แสดงผ่านแชทอย่างเดียว
  const chatMode = cfg.hudMode === 'chat';
  // v1.4.0: resource อื่น (เช่น sixski-hud) ปิด HUD ของ rp-needs ได้ชั่วคราว กันแสดงซ้ำ (ไม่บันทึกลง config)
  let hudSuppressed = false;
  // v1.6.0: resource อื่น (sixski-hud) ขอปิดการหมดสติของ rp-needs ชั่วคราว: ค่าค้างที่ 0 ได้ แล้ว resource นั้นจัดการเอง (ลดเลือดจนล้ม) · ไม่บันทึกลง config
  let faintBy = '';
  const push = (st) => { if (!chatMode && !hudSuppressed) bridge.toClient(st.player, 'rp-needs:update', core.snapshot(st.needs)); };

  function statusLine(needs) {
    const n = core.snapshot(needs);
    return '🍗 อาหาร ' + n.food + '% · 💧 น้ำ ' + n.water + '% · ⚡ พลังงาน ' + n.energy + '%';
  }
  function sendStatus(st) { bridge.chat(st.player, statusLine(st.needs)); }

  function persist(st) {
    storage.set(bridge.key(st.player), { ...core.snapshot(st.needs), savedAt: now() });
  }

  function update(st, next) {
    const changes = core.levelChanges(st.needs, next, cfg);
    st.needs = next;
    for (const c of changes) {
      if (c.to === 'warn' && c.from === 'ok') bridge.chat(st.player, MSG.warn[c.stat]);
      if (c.to === 'crit') bridge.chat(st.player, MSG.crit[c.stat]);
    }
    const shouldSlow = core.anyAt(next, cfg, 'crit') || core.anyAt(next, cfg, 'out');
    if (shouldSlow !== st.slow) { st.slow = shouldSlow; bridge.setSlow(st.player, shouldSlow); }

    if (core.anyAt(next, cfg, 'out') && !faintBy) {
      bridge.chat(st.player, 'คุณหมดสติ... ตื่นขึ้นมาที่ห้องพยาบาล');
      for (const s of core.STATS) if (st.needs[s] <= 0) st.needs[s] = cfg.faint.resetTo;
      st.resting = false;
      bridge.faint(st.player, cfg.faint.infirmary);
    }
    push(st);
  }

  // ---------- เข้า / ออก ----------
  function join(player) {
    const saved = storage.get(bridge.key(player));
    let needs = core.createNeeds(saved);
    if (saved && !cfg.pauseWhileOffline && saved.savedAt) {
      needs = core.tick(needs, (now() - saved.savedAt) / 60000, cfg);
    }
    const st = { player, needs, resting: false, slow: false, last: now() };
    online.set(bridge.key(player), st);
    push(st);
    if (chatMode) sendStatus(st);
  }
  bridge.onJoin(join);

  bridge.onLeave((player) => {
    const st = online.get(bridge.key(player));
    if (!st) return;
    persist(st);
    online.delete(bridge.key(player));
    try { storage.save(); } catch (e) { console.error('[rp-needs] บันทึกไม่สำเร็จ', e); }
  });

  // ---------- วนลดค่าตามเวลา ----------
  /** v1.9.0 ตั้งแต่รอบที่แล้วทำอะไรอยู่: ยืน เดิน วิ่ง หรือทำงาน */
  function activityNow(st, t, seconds) {
    const was = st.at; st.at = typeof bridge.pos === 'function' ? bridge.pos(st.player) : null;
    return core.activityOf(was, st.at, seconds, t < (st.workUntil || 0));
  }
  function tickAll() {
    const t = now();
    for (const st of online.values()) {
      const minutes = (t - st.last) / 60000;
      st.last = t;
      const act = activityNow(st, t, minutes * 60);
      if (st.frozen) continue;   // v1.8.0 แอดมินเปิดอมตะ = ข้าวน้ำไม่ลด
      update(st, core.tick(st.needs, minutes, cfg, { resting: st.resting, factor: cfg.activity[act] }));
      if (st.resting && st.needs.energy >= 100) {
        st.resting = false;
        bridge.chat(st.player, 'คุณพักผ่อนเต็มที่แล้ว');
      }
    }
  }

  function saveAll() {
    for (const st of online.values()) persist(st);
    try { storage.save(); } catch (e) { console.error('[rp-needs] บันทึกไม่สำเร็จ', e); }
  }

  // แจ้งสถานะในแชทเป็นระยะ (โหมด chat เท่านั้น)
  function statusAll() {
    for (const st of online.values()) {
      if (cfg.chatStatusOnlyLow && !core.STATS.some((s) => st.needs[s] < cfg.warnAt)) continue;
      sendStatus(st);
    }
  }

  const timers = [
    setIntervalFn(tickAll, cfg.tickSeconds * 1000),
    setIntervalFn(saveAll, cfg.saveIntervalSeconds * 1000)
  ];
  if (chatMode && cfg.chatStatusMinutes > 0) timers.push(setIntervalFn(statusAll, cfg.chatStatusMinutes * 60000));

  // v1.9.1 restart ตอนมีคนออนไลน์: เกมไม่ส่งว่าเข้าเซิร์ฟซ้ำ จึงดึงคนที่อยู่แล้วกลับมาเอง (เดิมหลอดหายจนกว่าจะออกแล้วเข้าใหม่)
  function adoptOnline() {
    let list = []; try { list = (typeof bridge.all === 'function' && bridge.all()) || []; } catch (e) { console.error('[rp-needs] read online players failed', e); }
    let n = 0;
    for (const p of list) { try { if (p && !online.has(bridge.key(p))) { join(p); n++; } } catch (e) { console.error('[rp-needs] load online player failed', e); } }
    if (n) console.log('[rp-needs] players already online: ' + n);
  }
  adoptOnline();
  // ปิด resource = บันทึกค่าล่าสุดก่อน (เดิมย้อนไปได้ถึง 1 นาที)
  if (typeof bridge.onStop === 'function') bridge.onStop(() => { saveAll(); timers.forEach(clearInterval); });

  // ---------- คำสั่ง ----------
  const itemList = () => Object.entries(cfg.items).map(([id, it]) => id + ' (' + it.label + ')').join(', ');

  function consume(st, id) {
    const item = cfg.items[id];
    if (!item) return bridge.chat(st.player, 'ไม่มีของชื่อ "' + id + '" — มี: ' + itemList());
    if (!cfg.freeConsume) return bridge.chat(st.player, 'ต้องซื้อจากร้านก่อน (ระบบร้านค้ายังไม่เชื่อม)');
    update(st, core.applyItem(st.needs, item));
    bridge.chat(st.player, 'คุณใช้ ' + item.label);
  }

  bridge.onCommand((player, cmd, args) => {
    const st = online.get(bridge.key(player));
    if (!st) return;
    switch (cmd) {
      case 'needs':
        return sendStatus(st);
      case 'eat':
      case 'drink':
      case 'use':
        if (!args[0]) return bridge.chat(player, 'ใช้: /' + cmd + ' <ชื่อของ> — มี: ' + itemList());
        return consume(st, args[0].toLowerCase());
      case 'rest':
        st.resting = !st.resting;
        return bridge.chat(player, st.resting ? 'คุณนั่งพัก... พลังงานกำลังฟื้น (/rest อีกครั้งเพื่อลุก)' : 'คุณลุกขึ้นแล้ว');
      case 'setneeds': {
        if (!isAdmin(player)) return bridge.chat(player, 'คำสั่งนี้สำหรับแอดมิน');
        const [who, food, water, energy] = args;
        const target = [...online.values()].find((s) => bridge.key(s.player) === who || bridge.name(s.player) === who);
        if (!target || energy === undefined) return bridge.chat(player, 'ใช้: /setneeds <ชื่อหรือรหัส> <อาหาร> <น้ำ> <พลังงาน>');
        update(target, core.createNeeds({ food: +food, water: +water, energy: +energy }));
        return bridge.chat(player, 'ตั้งค่าให้ ' + bridge.name(target.player) + ' แล้ว');
      }
      default:
        return undefined;
    }
  });

  // ---------- API ให้ resource อื่นเรียก (เช่น ร้านค้า, ห้องโถงใหญ่, หอพัก) ----------
  const api = {
    get(player) { const st = online.get(bridge.key(player)); return st ? core.snapshot(st.needs) : null; },
    add(player, stat, amount) { const st = online.get(bridge.key(player)); if (st) update(st, core.addStat(st.needs, stat, amount)); },
    consume(player, itemId) { const st = online.get(bridge.key(player)); if (st) consume(st, itemId); },
    setResting(player, on) { const st = online.get(bridge.key(player)); if (st) st.resting = !!on; },
    // v1.8.0 หยุดลดค่า (ใช้กับโหมดอมตะของ sixski-admin) · หายเองตอนออกเกม
    setFrozen(player, on) { const st = online.get(bridge.key(player)); if (!st) return false; st.frozen = !!on; return true; },
    isFrozen(player) { const st = online.get(bridge.key(player)); return !!(st && st.frozen); },
    // v1.9.0 resource อื่นบอกว่าคนนี้กำลังทำงานอยู่อีก sec วินาที (ปลูก ตกปลา จับโนม) = หิวเท่าวิ่งแม้ยืนอยู่กับที่
    work(player, sec) { const st = online.get(bridge.key(player)); if (!st) return false; const s = Math.max(1, Math.min(300, Number(sec) || 30)); st.workUntil = Math.max(st.workUntil || 0, now() + s * 1000); return true; },
    _tickAll: tickAll,
    _statusAll: statusAll,
    _saveAll: saveAll,
    _stop() { timers.forEach(clearInterval); }
  };
  // ---------- v1.3.0 ตั้งค่าจากเมนูแอดมิน (sixski-admin) ----------
  const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null; };
  function getConfig() {
    return {
      decayPerMinute: { ...cfg.decayPerMinute }, activity: { ...cfg.activity }, warnAt: cfg.warnAt, critAt: cfg.critAt,
      faint: { resetTo: cfg.faint.resetTo, infirmary: cfg.faint.infirmary || null, suppressedBy: faintBy || null },
      pauseWhileOffline: !!cfg.pauseWhileOffline, freeConsume: !!cfg.freeConsume,
      items: Object.entries(cfg.items || {}).map(([id, it]) => ({ id, label: it.label || id, icon: it.icon || '', food: +it.food || 0, water: +it.water || 0, energy: +it.energy || 0 })),
    };
  }
  // patch = เฉพาะช่องที่จะเปลี่ยน · คืน { ok, error? }
  function setConfig(patch) {
    patch = patch || {};
    if (patch.decayPerMinute) for (const s of core.STATS) { const v = num(patch.decayPerMinute[s], 0, 100); if (v != null && patch.decayPerMinute[s] !== undefined) cfg.decayPerMinute[s] = Math.round(v * 1000) / 1000; }
    if (patch.activity && typeof patch.activity === 'object') cfg.activity = core.cleanActivity({ ...cfg.activity, ...patch.activity });
    if (patch.warnAt !== undefined) { const v = num(patch.warnAt, 1, 99); if (v != null) cfg.warnAt = v; }
    if (patch.critAt !== undefined) { const v = num(patch.critAt, 0, 98); if (v != null) cfg.critAt = v; }
    if (cfg.critAt >= cfg.warnAt) cfg.critAt = Math.max(0, cfg.warnAt - 1);
    if (patch.faint) {
      if (patch.faint.resetTo !== undefined) { const v = num(patch.faint.resetTo, 1, 100); if (v != null) cfg.faint.resetTo = v; }
      if (patch.faint.infirmary !== undefined) {
        const p = patch.faint.infirmary;
        cfg.faint.infirmary = p && [p.x, p.y, p.z].every((n) => Number.isFinite(Number(n))) ? { x: +p.x, y: +p.y, z: +p.z } : null;
      }
    }
    if (patch.pauseWhileOffline !== undefined) cfg.pauseWhileOffline = !!patch.pauseWhileOffline;
    if (patch.freeConsume !== undefined) cfg.freeConsume = !!patch.freeConsume;
    if (Array.isArray(patch.items)) {
      const items = {};
      for (const it of patch.items.slice(0, 100)) {
        const id = String(it.id || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
        if (!id || items[id]) continue;
        items[id] = { label: String(it.label || id).slice(0, 40), food: num(it.food, -100, 100) || 0, water: num(it.water, -100, 100) || 0, energy: num(it.energy, -100, 100) || 0 };
        if (it.icon) items[id].icon = String(it.icon).slice(0, 4);
      }
      cfg.items = items;
    }
    try { if (saveCfg) saveCfg(); } catch (e) { return { ok: false, error: 'บันทึกค่าไม่ได้: ' + e.message }; }
    return { ok: true };
  }
  api.getConfig = getConfig;
  api.setHudSuppressed = (on) => { hudSuppressed = !!on; if (hudSuppressed) for (const st of online.values()) bridge.toClient(st.player, 'rp-needs:hide', { hidden: true }); return true; };
  api.setConfig = setConfig;
  api.setFaintSuppressed = (on, by) => {
    const next = on ? String(by || 'other').slice(0, 40) : '';
    if (next !== faintBy) console.log('[rp-needs] faint ' + (next ? 'OFF - handled by ' + next : 'ON again'));
    faintBy = next;
    return true;
  };
  api.faintSuppressedBy = () => faintBy || null;

  globalThis.rpNeeds = api;
  // v1.2.0: เปิด API ให้ resource อื่น (เช่น sixski-admin) เรียกผ่าน Exports.get("rp-needs", "api")
  try {
    if (globalThis.Exports && typeof globalThis.Exports.register === 'function') {
      globalThis.Exports.register('api', {
        get: (player) => api.get(player),
        add: (player, stat, amount) => api.add(player, stat, amount),
        consume: (player, itemId) => api.consume(player, itemId),
        setResting: (player, on) => api.setResting(player, on),
        setFrozen: (player, on) => api.setFrozen(player, on),
        isFrozen: (player) => api.isFrozen(player),
        work: (player, sec) => api.work(player, sec),
        // เติมค่าหลายอย่างพร้อมกัน เช่น refill(player, ["food", "water"]) = เต็ม 100
        getConfig: () => getConfig(),
        setHudSuppressed: (on) => api.setHudSuppressed(on),
        setFaintSuppressed: (on, by) => api.setFaintSuppressed(on, by),
        faintSuppressedBy: () => api.faintSuppressedBy(),
        setConfig: (patch) => setConfig(patch),
        refill(player, stats) {
          const list = Array.isArray(stats) && stats.length ? stats : ['food', 'water'];
          let ok = false;
          for (const s of list) { if (core.STATS.includes(s)) { api.add(player, s, 100); ok = true; } }
          return ok && !!api.get(player);
        },
      });
    }
  } catch (e) { console.warn('[rp-needs] export api failed:', e.message); }
  console.log('[rp-needs] v' + cfg.version + ' พร้อมทำงาน');
  return api;
}

module.exports = { start };
