// =====================================================================
// Portkey_Mic v1.1.0: หน้า "ไมค์" ในเมนู Home (sixski-admin v1.9.1+)
//   🎙 ระยะเสียง : กระซิบ / ปกติ / ตะโกน (เมตร) · บันทึก · คืนค่าเริ่มต้น 1.5 / 15 / 40
//   👥 ผู้เล่นออนไลน์ : จุดเขียว = กำลังพูด · โหมดตอนนี้ · ปุ่มใบ้ / เลิกใบ้ (ผูกกับตัวละคร)
//   🔇 ใบ้ไว้แต่ออฟไลน์ : เลิกใบ้ได้
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "mic";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  const NAMES = ["กระซิบ", "ปกติ", "ตะโกน"];
  const KEYS = ["whisper", "normal", "shout"];

  const st = document.createElement("style");
  st.textContent = `.mic-card{border:1px solid rgba(214,178,98,.35);border-radius:10px;padding:12px 14px;margin-bottom:12px}
.mic-h{font-weight:700;margin-bottom:8px}
.mic-row{display:grid;grid-template-columns:90px 1fr 72px;align-items:center;gap:10px;margin:8px 0}
.mic-row input[type=range]{width:100%}
.mic-row b{text-align:right}
.mic-t{width:100%;border-collapse:collapse}
.mic-t th,.mic-t td{padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left}
.mic-mu{opacity:.65;font-size:12px}
.mic-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#4a4235;margin-right:6px}
.mic-dot.on{background:#9be37a;box-shadow:0 0 6px #9be37a}
.mic-off{color:#ff8f73}
.mic-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}`;
  document.head.appendChild(st);

  let X = null, draft = null;
  const fmt = (m) => `${Math.round(Number(m) * 10) / 10} ม.`;

  function rangesCard() {
    const L = X.limits || {}, R = draft || X.ranges;
    const rows = KEYS.map((k, i) => {
      const [lo, hi] = L[k] || [0.5, 120];
      return `<div class="mic-row"><span>${NAMES[i]}</span><input type="range" id="mic-${k}" min="${lo}" max="${hi}" step="0.5" value="${R[k]}"><b id="mic-${k}-v">${fmt(R[k])}</b></div>`;
    }).join("");
    const D = X.defaults || { whisper: 1.5, normal: 10, shout: 20 };
    return `<div class="mic-card"><div class="mic-h">🎙 ระยะเสียง (ผู้เล่นกด PgUp สลับโหมด)</div>${rows}
      <div class="mic-acts"><button class="btn p" data-mic="save">💾 บันทึก</button><button class="btn" data-mic="reset">↩ ค่าเริ่มต้น (${D.whisper} / ${D.normal} / ${D.shout} ม.)</button></div>
      <div class="mic-mu" style="margin-top:6px">เสียงดังเต็มตอนใกล้ แล้วค่อยๆ เบาลงจนเงียบที่ขอบระยะ · ได้ยินพร้อมกันสูงสุด 6 คน (ข้อจำกัดของเกม)${X.voice ? "" : ` · <span class="mic-off">เซิร์ฟนี้ไม่มีแชทเสียงของเกม (อัปเดต ArcaneMP)</span>`}</div></div>`;
  }
  function onlineCard() {
    const body = (X.online || []).map((p) => `<tr><td><span class="mic-dot${p.talking ? " on" : ""}"></span>[${esc(p.sid)}] ${esc(p.name)}</td>
      <td>${esc(NAMES[p.tier] || "ปกติ")} ${fmt(X.ranges[KEYS[p.tier]] || 0)}</td>
      <td>${p.muted ? `<span class="mic-off">🔇 ถูกใบ้</span>` : "ปกติ"}</td>
      <td>${p.loaded ? `<button class="btn sm${p.muted ? "" : " d"}" data-mic="mute" data-key="${esc(p.key)}" data-on="${p.muted ? "0" : "1"}" data-name="${esc(p.name)}">${p.muted ? "🔊 เลิกใบ้" : "🔇 ใบ้"}</button>` : `<span class="mic-mu">กำลังโหลดตัวละคร</span>`}</td></tr>`).join("")
      || `<tr><td colspan="4" class="mic-mu">ไม่มีผู้เล่นออนไลน์</td></tr>`;
    return `<div class="mic-card"><div class="mic-h">👥 ผู้เล่นออนไลน์ (จุดเขียว = กำลังพูด)</div>
      <table class="mic-t"><tr><th>ผู้เล่น</th><th>โหมด</th><th>ไมค์</th><th></th></tr>${body}</table>
      <div class="mic-mu" style="margin-top:6px">ใบ้ผูกกับตัวละคร ออกแล้วเข้าใหม่ก็ยังโดนอยู่ จนกว่าจะกดเลิกใบ้</div></div>`;
  }
  function offCard() {
    const list = X.offMuted || [];
    if (!list.length) return "";
    const body = list.map((p) => `<tr><td>${esc(p.name)}</td><td class="mic-mu">${p.mutedBy ? `ใบ้โดย ${esc(p.mutedBy)}` : ""}</td>
      <td><button class="btn sm" data-mic="mute" data-key="${esc(p.key)}" data-on="0" data-name="${esc(p.name)}">🔊 เลิกใบ้</button></td></tr>`).join("");
    return `<div class="mic-card"><div class="mic-h">🔇 ใบ้ไว้ (ออฟไลน์อยู่) ${list.length} คน</div><table class="mic-t">${body}</table></div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="mic">${rangesCard()}${onlineCard()}${offCard()}</div>`;
  }
  function readDraft() {
    const out = {};
    for (const k of KEYS) { const el = document.getElementById(`mic-${k}`); out[k] = el ? Number(el.value) : (draft || X.ranges)[k]; }
    return out;
  }
  function click(e) {
    const el = e.target.closest("[data-mic]");
    if (!el || el.disabled || !X) return false;
    const d = el.dataset, a = d.mic;
    if (a === "save") {
      const r = readDraft();
      if (!(r.whisper <= r.normal && r.normal <= r.shout)) { SX.toast("ระยะต้องเรียง กระซิบ ≤ ปกติ ≤ ตะโกน", false); return true; }
      act("ranges", r); draft = null; return true;
    }
    if (a === "reset") { SX.askText("คืนค่าเริ่มต้น", `ตั้งระยะกลับเป็น กระซิบ ${(X.defaults || {}).whisper} · ปกติ ${(X.defaults || {}).normal} · ตะโกน ${(X.defaults || {}).shout} เมตร?`, null, () => { draft = null; act("reset", {}); }, { ok: "คืนค่า" }); return true; }
    if (a === "mute") {
      const on = d.on === "1";
      if (on) SX.askText("ใบ้ผู้เล่น", `ใบ้ ${d.name}? ไม่มีใครได้ยินเสียงจนกว่าจะเลิกใบ้ (เข้าเกมใหม่ก็ยังโดน)`, null, () => act("mute", { key: d.key, on: true }), { ok: "🔇 ใบ้", danger: true });
      else act("mute", { key: d.key, on: false });
      return true;
    }
    return false;
  }
  function input(e) {
    const t = e.target;
    if (!t || !X || !/^mic-(whisper|normal|shout)$/.test(t.id || "")) return false;
    draft = readDraft();
    const v = document.getElementById(`${t.id}-v`); if (v) v.textContent = fmt(t.value);
    return true;
  }
  SX.registerPage(ID, { render, click, input, change: () => false, data(d) { X = d; return true; } });
})();
