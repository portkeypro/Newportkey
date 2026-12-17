// ตัวช่วยที่ทุกหน้าของ Portkey_Emote ใช้ร่วมกัน: คุยกับ client script, toast, ชื่อปุ่ม
const PK = (() => {
  function send(name, payload) {
    if (typeof callEvent === "function") callEvent(name, payload == null ? null : JSON.stringify(payload));
  }
  function on(name, fn) {
    window.addEventListener(name, (e) => {
      let d = e.detail;
      if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* ข้อความธรรมดา */ } }
      fn(d);
    });
  }
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // ชื่อปุ่มของเกม -> KeyboardEvent.code (ใช้เทียบตอนหน้าต่างรับคีย์บอร์ดอยู่)
  function keyToCode(k) {
    k = String(k || "").toLowerCase();
    if (/^f\d{1,2}$/.test(k)) return k.toUpperCase();
    if (/^[a-z]$/.test(k)) return "Key" + k.toUpperCase();
    if (/^[0-9]$/.test(k)) return "Digit" + k;
    if (/^num(pad)?\d$/.test(k)) return "Numpad" + k.slice(-1);
    const named = { backspace: "Backspace", delete: "Delete", insert: "Insert", home: "Home", end: "End", pageup: "PageUp", pagedown: "PageDown", up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", tab: "Tab" };
    return named[k] || "";
  }
  function keyLabel(k) {
    k = String(k || "");
    if (/^num(pad)?\d$/.test(k)) return "Num" + k.slice(-1);
    const named = { pageup: "PgUp", pagedown: "PgDn", up: "↑", down: "↓", left: "←", right: "→" };
    return named[k] || k.toUpperCase();
  }
  let toastTimer = 0;
  function toast(msg, ok = true) {
    let t = document.getElementById("pk-toast");
    if (!t) { t = document.createElement("div"); t.id = "pk-toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.toggle("bad", !ok);
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }
  on("pk:toast", (d) => d && toast(d.msg, d.ok !== false));
  return { send, on, esc, keyToCode, keyLabel, toast, ready: () => send("pk:ready", null) };
})();
