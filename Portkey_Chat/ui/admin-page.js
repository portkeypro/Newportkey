// =====================================================================
// Portkey_Chat v1.3.0: หน้า "แชท" ในเมนู Home (sixski-admin)
//   ระยะ 3 ปุ่ม (เมตร) · เวลาที่ข้อความอยู่บนหัว · ความสูงและขนาดตัวหนังสือบนหัว · ตำแหน่งกล่องแชท · บันทึก · ค่าเริ่มต้น
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "chat";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const FIELDS = [["near", "ระยะใกล้", "ม."], ["mid", "ระยะกลาง", "ม."], ["far", "ระยะไกล", "ม."], ["seconds", "อยู่บนหัวนาน", "วินาที"], ["height", "ความสูงจากหัว", "ซม. (ติดลบ = ต่ำลง)"], ["size", "ขนาดตัวหนังสือบนหัว", "ยิ่งมากยิ่งใหญ่"],
    ["x", "กล่องห่างจากขอบซ้าย", "ยิ่งมากยิ่งไปทางขวา"], ["y", "กล่องห่างจากขอบบน", "ยิ่งมากยิ่งต่ำลง"]];
  const st = document.createElement("style");
  st.textContent = `.pkc-card{border:1px solid rgba(214,178,98,.35);border-radius:10px;padding:12px 14px;margin-bottom:12px}
.pkc-row{display:grid;grid-template-columns:140px 110px 1fr;align-items:center;gap:10px;margin:8px 0}
.pkc-mu{opacity:.65;font-size:12px;margin-top:8px}.pkc-warn{color:#ff8f73}
.pkc-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}`;
  document.head.appendChild(st);

  let X = null, draft = null;
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const v = draft || X.config;
    const rows = FIELDS.map(([k, name, unit]) => `<div class="pkc-row"><span>${name}</span><input class="in" type="number" id="pkc-${k}" min="${X.limits[k][0]}" max="${X.limits[k][1]}" step="${["size", "x", "y"].includes(k) ? 1 : 0.5}" value="${esc(v[k])}"><span>${unit}</span></div>`).join("");
    const D = X.defaults;
    return `<div class="pkc-card"><b>💬 แชทและข้อความบนหัว</b>${rows}
      <div class="pkc-acts"><button class="btn p" data-pkc="save">💾 บันทึก</button><button class="btn" data-pkc="reset">↩ ค่าเริ่มต้น (${D.near} / ${D.mid} / ${D.far} ม.)</button></div>
      <div class="pkc-mu">ระยะคือปุ่ม 3 ปุ่มใต้ช่องพิมพ์ของผู้เล่น คนที่อยู่ในระยะเท่านั้นที่เห็นข้อความ · ถ้าข้อความบนหัวทับชื่อ ให้เพิ่มความสูง · ข้อความยาวอยู่นานขึ้นเอง · กล่องแชทของทุกคนย้ายทันทีที่บันทึก และไม่หลุดขอบจอ</div>
      ${X.oldChat ? `<div class="pkc-mu pkc-warn">⚠ ยังมีแชทเดิม Portkey_THChat อยู่ในโฟลเดอร์ resources ให้ปิดแล้วย้ายโฟลเดอร์ออก</div>` : ""}</div>`;
  }
  function read() {
    const out = {};
    for (const [k] of FIELDS) { const e = document.getElementById(`pkc-${k}`); out[k] = e ? (e.value === "" ? "" : Number(e.value)) : (draft || X.config)[k]; }
    return out;
  }
  function click(e) {
    const el = e.target.closest("[data-pkc]");
    if (!el || el.disabled || !X) return false;
    if (el.dataset.pkc === "save") {
      const d = read(); draft = d;
      if (!(d.near < d.mid && d.mid < d.far)) { SX.toast("ระยะต้องเรียง ใกล้ < กลาง < ไกล", false); return true; }
      SX.act(ID, "save", d);
    } else SX.askText("คืนค่าเริ่มต้น", "ตั้งค่าแชทกลับเป็นค่าเริ่มต้นทั้งหมด?", null, () => { draft = null; SX.act(ID, "reset", {}); }, { ok: "คืนค่า" });
    return true;
  }
  function input(e) {
    if (!X || !/^pkc-/.test((e.target && e.target.id) || "")) return false;
    draft = read();
    return true;
  }
  const same = (a, b) => FIELDS.every(([k]) => Number(a[k]) === Number(b[k]));
  SX.registerPage(ID, { render, click, input, change: () => false, data(d) { X = d; if (draft && same(draft, d.config)) draft = null; return true; } });
})();
