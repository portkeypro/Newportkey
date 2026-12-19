// ตัวช่วยที่ทุกหน้าใช้ร่วมกัน: คุยกับ client script, ปุ่มปิด, toast, กล่องยืนยัน
const PK = (() => {
  const handlers = {};
  let closeCode = "";

  function send(name, payload) {
    if (typeof callEvent === "function") callEvent(name, payload == null ? null : JSON.stringify(payload));
  }
  function on(name, fn) {
    (handlers[name] ||= []).push(fn);
    window.addEventListener(name, (e) => {
      let d = e.detail;
      if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* ข้อความธรรมดา */ } }
      fn(d);
    });
  }
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function keyToCode(k) {
    k = String(k || "").toLowerCase();
    if (/^f\d{1,2}$/.test(k)) return k.toUpperCase();
    if (/^[a-z]$/.test(k)) return "Key" + k.toUpperCase();
    if (/^[0-9]$/.test(k)) return "Digit" + k;
    return "";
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

  // กล่องยืนยัน (ไม่ใช้ window.confirm เพราะจะทำให้เกมค้าง)
  function confirmBox(text) {
    return new Promise((resolve) => {
      let m = document.getElementById("pk-modal");
      if (!m) {
        m = document.createElement("div");
        m.id = "pk-modal"; m.className = "modal";
        m.innerHTML = `<div class="box"><div id="pk-modal-text"></div><div class="row" style="justify-content:flex-end"><button class="btn alt" id="pk-no">ยกเลิก</button><button class="btn bad" id="pk-yes">ยืนยัน</button></div></div>`;
        document.body.appendChild(m);
      }
      document.getElementById("pk-modal-text").textContent = text;
      m.classList.add("show");
      const done = (v) => { m.classList.remove("show"); resolve(v); };
      document.getElementById("pk-yes").onclick = () => done(true);
      document.getElementById("pk-no").onclick = () => done(false);
    });
  }

  function iconHtml(it) {
    return it.image
      ? `<img class="pic" src="${esc(it.image)}" data-fb="${esc(it.icon || "📦")}" alt="">`
      : `<div class="icon">${esc(it.icon || "📦")}</div>`;
  }
  // รูปโหลดไม่ได้ -> ใช้อีโมจิแทน
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("pic")) return;
    const d = document.createElement("div");
    d.className = "icon"; d.textContent = img.dataset.fb || "📦";
    img.replaceWith(d);
  }, true);

  window.addEventListener("keydown", (e) => {
    const typing = e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (e.key === "Escape" || (!typing && closeCode && e.code === closeCode)) {
      e.preventDefault();
      send("pk:close", null);
    }
  });
  on("pk:boot", (d) => { closeCode = keyToCode(d && d.closeKey); const h = document.getElementById("close-hint"); if (h && d && d.closeKey) h.textContent = `กด ${String(d.closeKey).toUpperCase()} หรือ Esc เพื่อปิด`; });
  on("pk:toast", (d) => d && toast(d.msg, d.ok !== false));
  document.addEventListener("click", (e) => { if (e.target && e.target.id === "close") send("pk:close", null); });

  return { send, on, esc, toast, confirmBox, iconHtml, ready: () => send("pk:ready", null) };
})();
