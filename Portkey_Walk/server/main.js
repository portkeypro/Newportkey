// =====================================================================
// Portkey_Walk (ฝั่งเซิร์ฟ)  v1.1.0
// งานจริงอยู่ฝั่งผู้เล่น (client/main.js) ตรงนี้มีแค่คำสั่งตรวจ /walkcheck
// แชตในเกมไม่มีฟอนต์ไทย ข้อความจึงเป็นอังกฤษ
// =====================================================================
"use strict";
const RES = "Portkey_Walk", VERSION = "1.1.0";
const GAITS = ["walk", "jog", "sprint", "idle", "slowwalk", "fastwalk", "none"];
const asked = new Set();   // คนที่เพิ่งพิมพ์ /walkcheck (ใช้แค่จับคู่คำตอบในเสี้ยววินาที ไม่บันทึก)
const say = (p, t) => { try { p.sendChat(`[Walk] ${t}`); } catch { /* ออกไปแล้ว */ } };
const parse = (d) => { if (typeof d !== "string") return d || {}; try { return JSON.parse(d) || {}; } catch { return {}; } };

Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").replace(/^\//, "").toLowerCase() !== "walkcheck") return;
  asked.add(player.id);
  player.emit("pkwalk:check", "{}");
});
Events.on("pkwalk:report", (player, raw) => {
  if (!player || !asked.delete(player.id)) return;
  const d = parse(raw), gait = GAITS.includes(d.gait) ? d.gait : "?";
  if (!d.api) return say(player, `v${VERSION} - NOT available on this game client`);
  say(player, `v${VERSION} - walk mode ${d.on ? "ON" : "OFF"} - now: ${gait}`);
  say(player, "W = walk, hold C = jog, hold Shift = sprint, let go = walk. Not working? Leave the game and join again.");
});
Events.on("playerDisconnect", (player) => { if (player) asked.delete(player.id); });
console.log(`[${RES}] v${VERSION} พร้อม`);
