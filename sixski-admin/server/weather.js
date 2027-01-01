// v1.33.0 สภาพอากาศสุ่มเปลี่ยนเองตามฤดู (เกมไม่เปลี่ยนให้เอง เซิร์ฟเป็นคนสุ่ม ทุกคนเห็นเหมือนกัน)
// ค่าที่จำ: settings.json ช่อง "wx" { auto, mins, at: เวลาที่จะเปลี่ยนครั้งถัดไป, then: แบบที่จะตามมาหลังครึ้ม }
// โอกาสออกของแต่ละฤดู: 0 ใบไม้ผลิ · 1 ร้อน · 2 ใบไม้ร่วง · 3 หนาว (เลขมาก = ออกบ่อย)
const TABLE = [
  { Clear: 30, LightClouds_01: 28, LightRain_01: 15, Misty_01: 12, Overcast_01: 8, Rainy: 7 },
  { Clear: 50, LightClouds_01: 30, Overcast_01: 8, LightRain_01: 5, Rainy: 4, Stormy_01: 3 },
  { Overcast_01: 24, Misty_01: 20, LightRain_01: 16, Rainy: 15, LightClouds_01: 12, Clear: 8, Stormy_01: 5 },
  { SnowLight_01: 28, Snow_01: 24, Overcast_01: 20, Misty_01: 12, LightClouds_01: 8, Clear: 8 },
];
const MINS = [10, 20, 30, 60];
const FAIR = new Set(["Clear", "LightClouds_01"]);                                        // ท้องฟ้าโปร่ง
const WET = new Set(["LightRain_01", "Rainy", "Stormy_01", "SnowLight_01", "Snow_01"]);   // ต้องครึ้มก่อน
const CLOUDY = "Overcast_01", LEAD_MS = 3 * 60000;                                        // ครึ้มนำ 3 นาที

/** สุ่ม 1 แบบของฤดู ไม่ซ้ำแบบเดิม · names = ชื่อที่เซิร์ฟนี้มี (ว่าง = ใช้ได้ทุกแบบ) */
function pick(season, now, names, rnd = Math.random) {
  const t = TABLE[season] || TABLE[1];
  let list = Object.entries(t).filter(([n]) => n !== now && (!names || !names.length || names.includes(n)));
  if (!list.length) list = Object.entries(t).filter(([n]) => n !== now);
  let r = rnd() * list.reduce((n, [, w]) => n + w, 0);
  for (const [n, w] of list) { r -= w; if (r < 0) return n; }
  return list[list.length - 1][0];
}
/** ขั้นถัดไป: คืน { weather, at, then } · จากฟ้าโปร่งไปฝน / หิมะ จะครึ้มก่อน */
function step(wx, season, now, names, time = Date.now(), rnd = Math.random) {
  const wait = () => time + Math.round(mins(wx) * 60000 * (0.8 + rnd() * 0.4));
  if (wx && wx.then && (TABLE[season] || TABLE[1])[wx.then]) return { weather: wx.then, at: wait(), then: null };
  const next = pick(season, now, names, rnd);
  if (WET.has(next) && FAIR.has(now) && (!names || !names.length || names.includes(CLOUDY))) return { weather: CLOUDY, at: time + LEAD_MS, then: next };
  return { weather: next, at: wait(), then: null };
}
const mins = (wx) => (MINS.includes(Number(wx && wx.mins)) ? Number(wx.mins) : 20);
module.exports = { TABLE, MINS, LEAD_MS, pick, step, mins };
