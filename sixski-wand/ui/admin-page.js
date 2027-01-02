// =====================================================================
// sixski-wand v1.0.1: หน้า 🪄 เก็บไม้กายสิทธิ์ ในเมนู ADMIN (sixski-admin)
// =====================================================================
(() => {
  const ID = "wandstow";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null;
  const KEYNAME = { mouse3: "ล้อเมาส์ (กดปุ่มกลาง)", mouse4: "ปุ่มข้างเมาส์ 1", mouse5: "ปุ่มข้างเมาส์ 2", wheelup: "เลื่อนล้อเมาส์ขึ้น", wheeldown: "เลื่อนล้อเมาส์ลง" };
  const keyName = (k) => KEYNAME[k] || String(k || "").toUpperCase();
  function render() {
    if (!X) return `<div class="dn-tip">กำลังโหลด…</div>`;
    const s = X.settings, ro = !X.can;
    const sw = (k, on) => SX.sw(on, ro ? "" : `data-wd="sw" data-k="${k}"`);
    const val = (k, i, a, b, v) => SX.row(ro ? "" : `data-wd="${k}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${esc(v)}</span>${ro ? "" : `<span class="ch">›</span>`}`);
    return `<div style="padding:4px 4px 10px;opacity:.85">ไม่ร่ายคาถาครบเวลาที่ตั้ง ไม้กายสิทธิ์จะถูกเก็บ (ร่ายคาถาไม่ได้) · ผู้เล่นกดปุ่มเพื่อควักไม้ แล้วร่ายได้ทันที · ไม่เก็บตอนขี่พาหนะ หรือตอนนั่ง / เต้น</div>
      <div class="sec h">🪄 เก็บไม้กายสิทธิ์อัตโนมัติ</div>
      ${SX.row("", `<span class="ic">⏻</span>`, "เปิดระบบ", s.enabled ? "เปิดอยู่" : "ปิดอยู่ (ร่ายได้ตลอด)", sw("enabled", s.enabled), false)}
      ${val("idle", "⏱", "เก็บไม้เมื่อไม่ร่ายคาถา", "5–600 วินาที", `${s.idleSec} วิ`)}
      ${val("key", "🖱", "ปุ่มควักไม้", "ตั้งต้น ล้อเมาส์ปุ่มกลาง (mouse3)", keyName(s.key))}
      <div class="sec h">ตอนเก็บไม้</div>
      ${SX.row("", `<span class="ic">🎯</span>`, "เล็งไม่ได้ด้วย", "ปุ่มเล็งใช้ไม่ได้จนกว่าจะควักไม้", sw("lockAim", s.lockAim), false)}
      ${SX.row("", `<span class="ic">🙌</span>`, "เล่นท่าเก็บ / ควักไม้", "ท่าของเกม คนอื่นเห็นด้วย", sw("anim", s.anim), false)}
      ${SX.row("", `<span class="ic">💬</span>`, "ป้ายบอกบนจอ", "\"กด … เพื่อหยิบไม้กายสิทธิ์\"", sw("hint", s.hint), false)}
      <div style="padding:10px 4px;opacity:.7">ตรวจในเกม: พิมพ์ /checkwand · sixski-wand v${esc(X.version)}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-wd]"); if (!el || !X || !X.can) return false;
    const a = el.dataset.wd, s = X.settings;
    if (a === "sw") { act("set", { [el.dataset.k]: !s[el.dataset.k] }); return true; }
    if (a === "idle") { SX.askText("เก็บไม้เมื่อไม่ร่ายคาถา", "จำนวนวินาที 5–600", String(s.idleSec), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 5 || n > 600) { SX.toast("ใส่ 5–600 วินาที", false); return false; } act("set", { idleSec: Math.round(n) }); }, { value: String(s.idleSec), ok: "บันทึก" }); return true; }
    if (a === "key") { SX.askText("ปุ่มควักไม้", "mouse3 = ล้อเมาส์ปุ่มกลาง · mouse4 / mouse5 = ปุ่มข้างเมาส์ · หรือตัวอักษร เช่น g", s.key, (v) => { if (!v) return false; act("set", { key: String(v).trim().toLowerCase() }); }, { value: s.key, max: 10, ok: "บันทึก" }); return true; }
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
