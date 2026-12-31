// portkey_models v1.0.14 — ที่เก็บไฟล์โมเดล (paks) + คำสั่งเช็กชุดกั๊ก /vestcheck
const VERSION = "1.0.14";
/** ให้ระบบอื่นเช็กว่าไฟล์โมเดลเป็นรุ่นไหน (เช่น /rosecheck ของ Portkey_Bag) */
Exports.register("api", { version: VERSION });

// v1.0.12 /vestcheck: ชุดกั๊กลายทาง (รอบทดลอง วางทับชุด Outfit_052 ของตัวละครหญิง)
// แชทในเกมไม่มีฟอนต์ไทย ข้อความเป็นภาษาอังกฤษ
const HOUSES = ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"], WAIT = 15000;
const asked = new Map(); // player.id → เวลาที่ถาม ใช้แค่ตอนรอคำตอบไม่กี่วินาที ไม่เก็บ
const say = (p, text, ok = true) => { try { Chat.sendToPlayer(p, text, { author: "Vest check", color: ok ? 0xe0b04fff : 0xe06b6bff }); } catch (e) { console.warn(`[portkey_models] chat: ${e && e.message}`); } };
/** รหัสชุดที่ใส่อยู่ ("" = ไม่ได้ใส่, null = อ่านไม่ได้) */
function outfitOf(p) {
  try { const m = p.gear.equipped() || {}, k = Object.keys(m).find((x) => x.toLowerCase() === "outfit"); return k && m[k] && m[k].itemId ? String(m[k].itemId) : ""; } catch { return null; }
}
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "vestcheck") return;
  const id = outfitOf(player), on = /^Outfit_052(_|$)/i.test(id || ""), house = String(player.house || ""), girl = player.gender !== "male";
  say(player, `portkey_models v${VERSION}`);
  say(player, id === null ? "Outfit: could not read it" : on ? `Outfit: ${id} OK` : `Outfit: ${id || "none"} -> wear Outfit 052 to see the vest`, on);
  say(player, HOUSES.includes(house) ? `House: ${house}` : "House: none -> the vest shows in Gryffindor red", HOUSES.includes(house));
  if (on) say(player, "TEST BUILD: on your body you should see the game shirt and our skirt. Tell us which one is missing");
  if (!girl) say(player, "This vest is for female characters only", false);
  asked.set(player.id, Date.now());
  player.emit("pkmodels:vest", "{}");
});
Events.onClient("pkmodels:vest", (player, raw) => {
  const t = asked.get(player.id); if (!t || Date.now() - t > WAIT) return;
  asked.delete(player.id);
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  const top = !!(d && d.top === true), low = !!(d && d.low === true);
  if (d && d.err === true) return say(player, "Files: could not test on your PC, send a picture", false);
  if (top && low) say(player, "Files: loaded on your PC. The vest and skirt stand in front of you for 20 seconds");
  else say(player, `Files: ${top ? "" : "vest "}${low ? "" : "skirt "}NOT loaded -> leave the game and join again`, false);
});
Events.on("playerDisconnected", (player) => { asked.delete(player.id); });
console.log(`[portkey_models] v${VERSION} ready`);
