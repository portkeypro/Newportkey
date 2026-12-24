// =====================================================================
// Portkey_Esc (ฝั่งเซิร์ฟ)  v1.1.0
// การปิดแท็บทำที่เครื่องผู้เล่น (client/main.js) · ที่นี่มีแค่ /esccheck ไว้ดูผลในแชท
// =====================================================================
const RES = "Portkey_Esc";
const VERSION = "1.1.0";
const WAIT_MS = 5000;
const PAGE_TH = { gear: "ชุดสวมใส่", inventory: "กระเป๋าของเกม", talents: "พรสวรรค์", quests: "เควสต์", mail: "จดหมายนกฮูก",
  collections: "สมุดสะสม", challenges: "ความท้าทาย", wheel: "วงล้อปุ่ม Tab", map: "แผนที่", settings: "ตั้งค่า" };

const pending = new Map();   // player.id -> ตัวจับเวลา (ใช้แค่ช่วงรอคำตอบ ไม่เก็บข้อมูลผู้เล่น)

function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "📖 เมนู ESC", color: 0xe3b93cff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function parse(raw) { if (raw && typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return null; } }
function endWait(id) { const t = pending.get(id); if (t === undefined) return false; clearTimeout(t); pending.delete(id); return true; }

function onChat(player, message, command) {
  if (String(command || "").toLowerCase() !== "esccheck") return;
  endWait(player.id);
  const id = player.id;
  pending.set(id, setTimeout(() => {
    pending.delete(id);
    say(player, `Portkey_Esc v${VERSION} · ❌ เครื่องคุณยังไม่ตอบ: ออกเกมแล้วเข้าใหม่ แล้วพิมพ์ /esccheck อีกครั้ง`);
  }, WAIT_MS));
  try { player.emit("pkesc:check", "{}"); } catch { /* ออกไปแล้ว */ }
}
Events.on("chatCommand", onChat);

Events.onClient("pkesc:result", (player, raw) => {
  if (!player || !endWait(player.id)) return;   // ไม่ได้ขอ = ไม่พิมพ์
  const d = parse(raw), got = new Map();
  for (const x of (d && Array.isArray(d.pages) ? d.pages : []).slice(0, 20)) if (x && Object.hasOwn(PAGE_TH, x.page)) got.set(x.page, x);
  const closed = [], open = [], bad = [];
  for (const [page, th] of Object.entries(PAGE_TH)) {
    const x = got.get(page);
    if (!x || typeof x.open !== "boolean") { bad.push(`${th} (${String((x && x.err) || "อ่านค่าไม่ได้").slice(0, 80)})`); continue; }
    (x.open ? open : closed).push(th);
    if (x.open !== !!x.want) bad.push(`${th} (${x.open ? "ควรปิดแต่ยังเปิด" : "ควรเปิดแต่ถูกปิด"}${x.err ? `: ${String(x.err).slice(0, 80)}` : ""})`);
  }
  say(player, `Portkey_Esc v${VERSION} · ${bad.length ? "❌ มีแท็บที่ไม่ตรง" : "✅ ปกติ"}`);
  say(player, `🔒 ปิด: ${closed.join(" · ") || "-"}`);
  say(player, `✅ เปิด: ${open.join(" · ") || "-"}`);
  if (bad.length) say(player, `⚠️ ไม่ตรง: ${bad.join(" · ")}`);
});

Events.on("playerDisconnected", (player) => { if (player) endWait(player.id); });
Events.on("resourceStop", (name) => { if (name === RES) for (const id of [...pending.keys()]) endWait(id); });

console.log(`[${RES}] v${VERSION} ready`);
