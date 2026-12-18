// =====================================================================
// Portkey_FxProbe 0.2.0 (ฝั่งเซิร์ฟเวอร์)
// หาพาธเอฟเฟกต์จาก Fx.catalog() แล้วเล่นให้ดูทีละอัน
//   /fxfind <คำค้น>   ค้นพาธที่มีคำนั้น แสดงเป็นรายการมีเลข (สูงสุด 20)
//   /fxfind <คำค้น> 2 หน้าที่ 2
//   /fxplay <เลข>     เล่นเอฟเฟกต์ลำดับนั้นตรงตำแหน่งคุณ 4 วินาที และบอกพาธในแชต
// =====================================================================

const RES = "Portkey_FxProbe";
const PAGE = 20;
const TTL = 4000;

const results = new Map(); // player.id -> [{name, path}]
let cache = null;

function say(player, text) {
  try { Chat.sendToPlayer(player, text, { author: "FxProbe", color: 0xfbbf24ff }); }
  catch { try { player.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
const fxOk = () => typeof Fx !== "undefined" && Fx && typeof Fx.create === "function";
const isFxPath = (v) => typeof v === "string" && /^\/Game\/[A-Za-z0-9_\-./]+$/.test(v) && !v.includes("..");
const shortPath = (p) => String(p || "").split("/").pop().split(".")[0];

// อ่านรายการเอฟเฟกต์ทั้งหมด (รูปแบบเดียวกับที่ Portkey_Farm ใช้)
function catalog() {
  if (cache) return cache;
  const out = [];
  try {
    const raw = fxOk() && typeof Fx.catalog === "function" ? Fx.catalog() : null;
    const push = (x) => {
      if (!x) return;
      const p = typeof x === "string" ? x : x.path || x.asset || "";
      if (!isFxPath(p)) return;
      out.push({ name: String((typeof x === "object" && (x.name || x.label)) || shortPath(p)), path: p });
    };
    const walk = (v) => {
      if (Array.isArray(v)) v.forEach((x) => (x && (x.items || x.effects) ? walk(x.items || x.effects) : push(x)));
      else if (v && typeof v === "object") { if (v.path) push(v); else for (const x of Object.values(v)) walk(x); }
    };
    walk(raw);
  } catch (e) { console.warn(`[${RES}] Fx.catalog ใช้ไม่ได้: ${e.message}`); }
  cache = out;
  return out;
}

function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "Overland" };
}

Events.on("chatCommand", (player, message, command) => {
  const c = String(command || "").toLowerCase();
  if (c !== "fxfind" && c !== "fxplay") return;
  const args = String(message || "").trim().split(/\s+/).slice(1);

  if (!fxOk()) return say(player, "เซิร์ฟนี้ไม่มี Fx ใช้งานไม่ได้");

  if (c === "fxfind") {
    const all = catalog();
    if (!all.length) return say(player, "Fx.catalog() ว่าง หรืออ่านไม่ได้");
    let page = 1;
    if (args.length > 1 && /^\d+$/.test(args[args.length - 1])) page = Math.max(1, Number(args.pop()));
    const q = args.join(" ").toLowerCase();
    if (!q) return say(player, `พิมพ์ /fxfind <คำค้น> เช่น /fxfind floo (มีเอฟเฟกต์ทั้งหมด ${all.length} รายการ)`);
    const hits = all.filter((x) => (x.name + " " + x.path).toLowerCase().includes(q));
    results.set(player.id, hits);
    if (!hits.length) return say(player, `ไม่พบเอฟเฟกต์ที่มีคำว่า "${q}"`);
    const pages = Math.ceil(hits.length / PAGE);
    page = Math.min(page, pages);
    const start = (page - 1) * PAGE;
    say(player, `พบ ${hits.length} รายการ หน้า ${page}/${pages} · เล่นด้วย /fxplay <เลข>`);
    hits.slice(start, start + PAGE).forEach((x, i) => say(player, `${start + i + 1}. ${x.name}`));
    if (page < pages) say(player, `หน้าถัดไป: /fxfind ${q} ${page + 1}`);
    return;
  }

  // fxplay
  const list = results.get(player.id) || [];
  const n = Number(args[0]);
  if (!list.length) return say(player, "ค้นก่อนด้วย /fxfind <คำค้น>");
  if (!Number.isInteger(n) || n < 1 || n > list.length) return say(player, `ใส่เลข 1 ถึง ${list.length}`);
  const at = posOf(player);
  if (!at) return say(player, "อ่านตำแหน่งคุณไม่ได้");
  const fx = list[n - 1];
  try {
    const e = Fx.create(`fxprobe_${player.id}_${Date.now()}`, fx.path, { x: at.x, y: at.y, z: at.z, yaw: at.yaw, scale: 1, ttl: TTL, streamRange: 15000 });
    try { if (e && at.areaId !== "Overland" && typeof e.setVirtualWorld === "function") e.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
    say(player, `${n}. ${fx.name}`);
    say(player, `พาธ: ${fx.path}`);
    console.log(`[${RES}] ${player.name || player.id} เล่น ${fx.path}`);
  } catch (e) { say(player, `เล่นไม่ได้: ${e.message}`); }
});
