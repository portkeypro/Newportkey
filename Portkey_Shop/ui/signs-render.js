// สร้าง HTML ของป้ายจากข้อมูลป้าย (ใช้ทั้งในเกมและในหน้าตัวอย่างของเมนู ADMIN › 🏪 ร้านค้า)
const PKSign = (() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // base = โฟลเดอร์ ui ของ Portkey_Bag (ใช้ตอนแสดงในหน้าของ resource อื่น เช่น เมนู F6)
  const url = (p, base) => (!p || /^(https?:|\/|data:)/.test(p) ? p : (base || "") + p);
  function html(sign, key, base) {
    if (!sign) return "";
    const icon = sign.icon ? `<img class="pk-icon" src="${esc(url(sign.icon, base))}" alt="">` : "";
    const text = sign.text ? `<span class="pk-text">${esc(sign.text)}</span>` : "";
    let top = "";
    if (sign.style === "image" && sign.image) {
      const inner = sign.overlay ? icon + text : "";
      top = `<div class="pk-board ${sign.overlay ? "" : "only-image"}" style="background-image:url('${esc(url(sign.image, base))}')">${inner}</div>`;
    } else if (icon || text) {
      top = `<div class="pk-plate">${icon}${text}</div>`;
    }
    const sub = sign.sub ? `<div class="pk-sub"><span class="pk-key">${esc(String(key || "E").toUpperCase())}</span>${esc(sign.sub)}</div>` : "";
    return `<div class="pk-sign" style="--sign-color:${esc(sign.color || "#f3d98a")}">${top}${sub}</div>`;
  }
  return { html, url };
})();
