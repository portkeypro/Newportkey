// portkey_models v1.0.17 — ที่เก็บไฟล์โมเดล (paks) + คำสั่งเช็กชุดกั๊ก /vestcheck
const VERSION = "1.0.17";
/** ให้ระบบอื่นเช็กว่าไฟล์โมเดลเป็นรุ่นไหน (เช่น /rosecheck ของ Portkey_Bag) */
Exports.register("api", { version: VERSION });

// /vestcheck: ชุดกั๊กลายทาง (รอบทดลอง วางทับชุด Outfit_076 ของตัวละครหญิง)
// แชทในเกมไม่มีฟอนต์ไทย ข้อความเป็นภาษาอังกฤษ
const HOUSES = ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"], WAIT = 15000;
const asked = new Map(); // player.id → เวลาที่ถาม ใช้แค่ตอนรอคำตอบไม่กี่วินาที ไม่เก็บ
const say = (p, text, ok = true) => { try { Chat.sendToPlayer(p, text, { author: "Vest check", color: ok ? 0xe0b04fff : 0xe06b6bff }); } catch (e) { console.warn(`[portkey_models] chat: ${e && e.message}`); } };
/** ใส่ชุดตัวแทนที่โชว์หน้าตาเป็น 076 อยู่ (Portkey_Clothes) → รหัสหน้าตา */
function lookOf(p) {
  try { const r = (p.inventory.list() || []).find((x) => x && x.equipped && /^Outfit_076(_|$)/i.test(String(x.appearanceOverride || ""))); return r ? String(r.appearanceOverride) : ""; } catch { return ""; }
}
/** รหัสชุดที่ใส่อยู่ ("" = ไม่ได้ใส่, null = อ่านไม่ได้) */
function outfitOf(p) {
  try { const m = p.gear.equipped() || {}, k = Object.keys(m).find((x) => x.toLowerCase() === "outfit"); return k && m[k] && m[k].itemId ? String(m[k].itemId) : ""; } catch { return null; }
}
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "vestcheck") return;
  const worn = outfitOf(player), id = /^Outfit_076(_|$)/i.test(worn || "") ? worn : lookOf(player) || worn, on = /^Outfit_076(_|$)/i.test(id || ""), house = String(player.house || ""), girl = player.gender !== "male";
  say(player, `portkey_models v${VERSION}`);
  say(player, id === null ? "Outfit: could not read it" : on ? `Outfit: ${id} OK` : `Outfit: ${id || "none"} -> wear Outfit 076 to see the vest`, on);
  say(player, HOUSES.includes(house) ? `House: ${house} (the vest should be in this colour)` : "House: none -> the vest shows in Gryffindor red", HOUSES.includes(house));
  if (!girl) say(player, "This vest is for female characters only", false);
  asked.set(player.id, Date.now());
  player.emit("pkmodels:vest", "{}");
});
Events.onClient("pkmodels:vest", (player, raw) => {
  const t = asked.get(player.id); if (!t || Date.now() - t > WAIT) return;
  asked.delete(player.id);
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  const loaded = !!(d && d.ok === true);
  if (d && d.err === true) return say(player, "Files: could not test on your PC, send a picture", false);
  if (loaded) say(player, "Files: a model stands in front of you for 20 seconds. Red vest dress with black strap shoes = new files OK. No shoes or a blue swirl vest = old files, restart the game");
  else say(player, "Files: NOT loaded -> leave the game and join again", false);
});
Events.on("playerDisconnected", (player) => { asked.delete(player.id); });
console.log(`[portkey_models] v${VERSION} ready`);
