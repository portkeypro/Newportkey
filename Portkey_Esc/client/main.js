// =====================================================================
// Portkey_Esc (ฝั่งผู้เล่น)  v1.0.0
// ปิดแท็บในเมนู ESC ของเกม (Field Guide): แท็บเป็นสีเทา กดเข้าไม่ได้ ปุ่มลัดของหน้านั้นใช้ไม่ได้
// อยากเปิดแท็บไหนกลับ: ลบชื่อออกจาก CLOSED · หยุด resource = เกมคืนทุกแท็บให้เอง
// =====================================================================
const RES = "Portkey_Esc";
const CLOSED = ["gear", "inventory", "talents", "quests", "mail", "collections", "challenges"];
const PAGES = [...CLOSED, "map", "settings"];   // ลำดับที่ /esccheck รายงาน
const RETRY_MS = 2000;

const held = new Set(), errors = {};
let retryTimer = null;

// ปิดทุกแท็บที่ยังปิดไม่สำเร็จ · แท็บหนึ่งพังไม่ลากแท็บอื่น
function closePages() {
  for (const page of CLOSED) {
    if (held.has(page)) continue;
    try { Game.setMenuPageEnabled(page, false); held.add(page); delete errors[page]; }
    catch (e) {
      if (!errors[page]) console.warn(`[${RES}] cannot close page ${page}`, e);
      errors[page] = String((e && e.message) || e).slice(0, 80);
    }
  }
  if (held.size === CLOSED.length && retryTimer !== null) { clearInterval(retryTimer); retryTimer = null; }
  return held.size === CLOSED.length;
}
if (!closePages()) retryTimer = setInterval(closePages, RETRY_MS);   // เกมยังไม่พร้อม: ลองใหม่จนครบ

// /esccheck: อ่านค่าจริงจากเกมส่งให้เซิร์ฟพิมพ์ในแชท
function readPage(page) {
  const out = { page, want: !CLOSED.includes(page), open: null, err: errors[page] || "" };
  try { out.open = !!Game.isMenuPageEnabled(page); }
  catch (e) { out.err = out.err || String((e && e.message) || e).slice(0, 80); }
  return out;
}
Events.on("pkesc:check", () => {
  held.clear();   // สั่งปิดซ้ำได้ ไม่มีผลเสีย
  closePages();
  Events.emitServer("pkesc:result", JSON.stringify({ pages: PAGES.map(readPage) }));
});

Events.on("resourceStop", (name) => {
  if (name === RES && retryTimer !== null) { clearInterval(retryTimer); retryTimer = null; }
});
