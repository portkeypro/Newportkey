// =====================================================================
// Portkey_FxProbe (ฝั่งเซิร์ฟเวอร์)
// พิมพ์ /fxprobe ในแชต: ให้เครื่องผู้เล่นรายงานชื่อ API ที่มีอยู่ (ไม่แก้อะไรในเกม)
// =====================================================================

const RES = "Portkey_FxProbe";
const CHUNK = 800;

function say(player, text) {
  try { Chat.sendToPlayer(player, text, { author: "FxProbe", color: 0xfbbf24ff }); }
  catch { try { player.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}

Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "fxprobe") return;
  say(player, "กำลังดึงรายชื่อ API ของเกม...");
  try { player.emit("fxprobe:run", JSON.stringify({})); }
  catch (e) { say(player, `ส่งคำสั่งไปเครื่องผู้เล่นไม่ได้: ${e && e.message}`); }
});

Events.onClient("fxprobe:report", (player, raw) => {
  let text = String(raw || "");
  console.log(`[${RES}] รายงาน API ของ ${player.name || player.id}:\n${text}`);
  for (let i = 0; i < text.length; i += CHUNK) say(player, text.slice(i, i + CHUNK));
  if (!text.length) say(player, "ไม่พบ API ที่ตรงกับคำค้นเลย");
});
