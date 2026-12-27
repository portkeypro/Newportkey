// ตัวช่วยที่ทุกหน้าของ Portkey_Clothes ใช้ร่วมกัน (ยกมาจาก Portkey_character): คุยกับ client script, toast, ชื่อปุ่ม (ยกมาจาก Portkey_Animation)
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
  // v1.1.0 กล้องหน้าร้าน: เลื่อนตัวละครไปฝั่งขวาของหน้าต่าง (panel) ให้ไม่โดนบัง
  // extra = เลื่อนกล้องซ้าย/ขวาเพิ่ม (ซม.) ที่ผู้เล่นปรับเอง
  function camera(frame, panel, extra = 0) {
    const right = panel ? panel.getBoundingClientRect().right + 20 : 0;
    const f = Math.min(0.6, right / Math.max(1, window.innerWidth));
    send("pk:camera", { ...frame, shift: f * frame.dist * Math.tan((frame.fov * Math.PI) / 360) + extra });
  }
  // v1.1.2 รูปชุดจากเว็บ cdn.tools.deniz.cyou: ลิงก์ที่แอดมินวาง -> เดาจากหมวด+เลขชุด (เพศ/บ้านของผู้เล่นก่อน)
  // เช่น Back_003_Common -> UI_T_GA_Back_003_M_Hufflepuff.webp · ไม่เจอเลย = ใช้รูปที่เกมถ่าย
  const WEB = "https://cdn.tools.deniz.cyou/icons/items/gear/UI_T_GA_";
  function picChain(id, manual, who) {
    const out = [];
    if (manual) out.push(manual);
    const m = /^(outfit|back|head|neck|hand|face)_(\d{3})/i.exec(String(id || ""));
    if (m) {
      const key = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + "_" + m[2];
      const g = who && who.g === "F" ? "F" : "M", o = g === "M" ? "F" : "M", h = (who && who.house) || "";
      const names = [h && `${key}_${g}_${h}`, `${key}_${g}`, h && `${key}_${o}_${h}`, `${key}_${o}`, h && `${key}_${h}`, key].filter(Boolean);
      for (const n of names) out.push(WEB + n + ".webp");
    }
    return out;
  }
  // จำผลไว้: id -> ลิงก์ที่ใช้ได้ / "" = ไม่มีรูปจากเว็บ
  const webOk = {};
  function webPic(id, manual, who) {
    if (webOk[id] === "") return "";
    const chain = picChain(id, manual, who);
    if (webOk[id] && chain.includes(webOk[id])) return `<img class="web" src="${esc(webOk[id])}" data-web="${esc(id)}" data-chain="${esc(JSON.stringify(chain))}" data-i="${chain.indexOf(webOk[id])}" alt="">`;
    if (!chain.length) { webOk[id] = ""; return ""; }
    return `<img class="web" src="${esc(chain[0])}" data-web="${esc(id)}" data-chain="${esc(JSON.stringify(chain))}" data-i="0" alt="">`;
  }
  // รูปโหลดไม่ได้ = ลองลิงก์ถัดไป · หมดแล้ว = แจ้งหน้าให้ใช้รูปที่เกมถ่าย
  const webFail = [];
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.dataset || !img.dataset.web) return;
    let chain = [];
    try { chain = JSON.parse(img.dataset.chain || "[]"); } catch { chain = []; }
    const i = Number(img.dataset.i || 0) + 1;
    if (i < chain.length) { img.dataset.i = String(i); img.src = chain[i]; return; }
    const id = img.dataset.web;
    webOk[id] = "";
    const parent = img.parentElement;
    img.remove();
    webFail.forEach((fn) => { try { fn(id, parent); } catch { /* ไม่เป็นไร */ } });
  }, true);
  document.addEventListener("load", (e) => {
    const img = e.target;
    if (img && img.tagName === "IMG" && img.dataset && img.dataset.web) webOk[img.dataset.web] = img.src;
  }, true);
  // ปุ่มที่กด: ตัวอักษรอ่านจากตำแหน่งปุ่ม แป้นไทยก็กดได้
  const keyOf = (e) => (/^Key[A-Z]$/.test(e.code || "") ? e.code.slice(3) : String(e.key || "")).toLowerCase();
  return { send, on, esc, keyOf, keyToCode, keyLabel, toast, camera, webPic, onWebFail: (fn) => webFail.push(fn), ready: () => send("pk:ready", null) };
})();
