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

/** v1.9.0 ตัวคูณตามกิจกรรม: idle = ยืนเฉยๆ · walk = เดิน · run = วิ่ง หรือกำลังทำงาน (ปลูก ตกปลา จับโนม) */
const ACTS = ['idle', 'walk', 'run'];
const ACT_DEFAULT = { idle: 0.5, walk: 1, run: 1.25 };
// ซม./วินาที: ช้ากว่า idle = ยืน · เร็วกว่า run = วิ่ง · เร็วกว่า ride = ขี่ไม้กวาด / วาร์ป (ไม่ได้ออกแรงเอง นับเท่าเดิน)
const SPEED = { idle: 20, run: 450, ride: 1200 };
/** a, b = { x, y, z, area } จุดก่อนหน้า / จุดนี้ · อ่านตำแหน่งไม่ได้ = นับเป็นเดิน */
function activityOf(a, b, seconds, working) {
  if (working) return 'run';
  if (!a || !b || a.area !== b.area || !(seconds > 0)) return 'walk';
  const v = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / seconds;
  if (!Number.isFinite(v) || v > SPEED.ride) return 'walk';
  return v < SPEED.idle ? 'idle' : v >= SPEED.run ? 'run' : 'walk';
}
function cleanActivity(v) {
  const out = {};
  for (const k of ACTS) { const n = v && v[k] !== null && v[k] !== '' ? Number(v[k]) : NaN; out[k] = Number.isFinite(n) ? Math.max(0, Math.min(5, n)) : ACT_DEFAULT[k]; }
  return out;
}

/** ลดค่าตามเวลา (minutes) · opts.factor = ตัวคูณตามกิจกรรม — ถ้าพักอยู่ พลังงานจะฟื้นและการลดอื่นช้าลง */
function tick(needs, minutes, cfg, opts = {}) {
  const out = { ...needs };
  const act = Number.isFinite(opts.factor) ? opts.factor : 1;
  const f = opts.resting ? cfg.restDecayFactor : act;
  out.food = clamp(out.food - cfg.decayPerMinute.food * minutes * f);
  out.water = clamp(out.water - cfg.decayPerMinute.water * minutes * f);
  out.energy = opts.resting
    ? clamp(out.energy + cfg.restRegenPerMinute * minutes)
    : clamp(out.energy - cfg.decayPerMinute.energy * minutes * act);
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

module.exports = { ACTS, ACT_DEFAULT, activityOf, cleanActivity, STATS, LABEL, clamp, createNeeds, tick, level, levelChanges, applyItem, addStat, snapshot, anyAt };
