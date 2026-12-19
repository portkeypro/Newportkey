'use strict';
// rp-needs v1.0.0 — ตรรกะล้วน ไม่แตะ API ของ ArcaneMP (ทดสอบได้ด้วย Node ปกติ)

const STATS = ['food', 'water', 'energy'];
const LABEL = { food: 'อาหาร', water: 'น้ำ', energy: 'พลังงาน' };

const clamp = (v) => Math.max(0, Math.min(100, Number.isFinite(v) ? v : 100));

function createNeeds(saved) {
  const n = {};
  for (const s of STATS) n[s] = clamp(saved && saved[s] !== undefined ? Number(saved[s]) : 100);
  return n;
}

/** ลดค่าตามเวลา (minutes) — ถ้าพักอยู่ พลังงานจะฟื้นและการลดอื่นช้าลง */
function tick(needs, minutes, cfg, opts = {}) {
  const out = { ...needs };
  const f = opts.resting ? cfg.restDecayFactor : 1;
  out.food = clamp(out.food - cfg.decayPerMinute.food * minutes * f);
  out.water = clamp(out.water - cfg.decayPerMinute.water * minutes * f);
  out.energy = opts.resting
    ? clamp(out.energy + cfg.restRegenPerMinute * minutes)
    : clamp(out.energy - cfg.decayPerMinute.energy * minutes);
  return out;
}

function level(v, cfg) {
  if (v <= 0) return 'out';
  if (v < cfg.critAt) return 'crit';
  if (v < cfg.warnAt) return 'warn';
  return 'ok';
}

/** คืนรายการค่าที่ระดับเปลี่ยน เช่น ok → warn */
function levelChanges(prev, next, cfg) {
  const list = [];
  for (const s of STATS) {
    const a = level(prev[s], cfg), b = level(next[s], cfg);
    if (a !== b) list.push({ stat: s, from: a, to: b });
  }
  return list;
}

function applyItem(needs, item) {
  const out = { ...needs };
  for (const s of STATS) out[s] = clamp(out[s] + (Number(item[s]) || 0));
  return out;
}

function addStat(needs, stat, amount) {
  if (!STATS.includes(stat)) throw new Error('unknown stat: ' + stat);
  return { ...needs, [stat]: clamp(needs[stat] + Number(amount)) };
}

/** ค่าที่ส่งไป HUD (ปัดเป็นจำนวนเต็ม) */
function snapshot(needs) {
  return { food: Math.round(needs.food), water: Math.round(needs.water), energy: Math.round(needs.energy) };
}

const anyAt = (needs, cfg, lv) => STATS.some((s) => level(needs[s], cfg) === lv);

module.exports = { STATS, LABEL, clamp, createNeeds, tick, level, levelChanges, applyItem, addStat, snapshot, anyAt };
