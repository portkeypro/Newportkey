// =====================================================================
// Portkey_Mic v1.13.0: หน้า "ไมค์" ในเมนู Home (sixski-admin v1.9.1+)
//   v1.6.0 แบบ "ม่านควันสีตามวง" (ค่าเริ่มต้น) + แถบ ความสูงม่าน / ความเข้มม่าน · ช่องควันของเกมโชว์เฉพาะแบบที่ใช้ควันของเกม
//   v1.5.0 ควันในเกมแยก 3 ช่อง กระซิบ / ปกติ / ตะโกน (อัตโนมัติ = หาควันสีใกล้เส้นวง ไม่เอาควันดำ)
//   🎙 ระยะเสียง : กระซิบ / ปกติ / ตะโกน (เมตร) · บันทึก · คืนค่าเริ่มต้น 1.5 / 10 / 20
//   💨 วงไมค์ & ควัน (v1.4.0) : เส้นวง / ความจาง / กี่วินาที / สี / แบบควัน / ควันในเกม / ขนาด / ความสูง · ▶ ลองดู (เห็นคนเดียว) · บันทึก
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
.mic-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.mic-row select{width:100%}
.mic-row.sel{grid-template-columns:90px 1fr}`;
  document.head.appendChild(st);

  let X = null, draft = null, lookDraft = null, pvTier = 1, volDraft = null;
  const LOOK_IDS = ["line", "alpha", "seconds", "color", "smoke", "size", "lift", "height", "strength"];
  const AUTO_TH = ["โทนฟ้า", "โทนขาว", "โทนแดงส้ม"];
  const fmt = (m) => `${Math.round(Number(m) * 10) / 10} ม.`;

  function rangesCard() {
    const L = X.limits || {}, R = draft || X.ranges;
    const rows = KEYS.map((k, i) => {
      const [lo, hi] = L[k] || [0.5, 120];
      return `<div class="mic-row"><span>${NAMES[i]}</span><input type="range" id="mic-${k}" min="${lo}" max="${hi}" step="0.5" value="${R[k]}"><b id="mic-${k}-v">${fmt(R[k])}</b></div>`;
    }).join("");
    const D = X.defaults || { whisper: 1.5, normal: 10, shout: 20 };
    return `<div class="mic-card"><div class="mic-h">🎙 ระยะเสียง (ผู้เล่นกดปุ่ม PgUp สลับโหมด)</div>${rows}
      <div class="mic-acts"><button class="btn p" data-mic="save">💾 บันทึก</button><button class="btn" data-mic="reset">↩ ค่าเริ่มต้น (${D.whisper} / ${D.normal} / ${D.shout} ม.)</button></div>
      <div class="mic-mu" style="margin-top:6px">เสียงดังเต็มตอนใกล้ แล้วค่อยๆ เบาลงจนเงียบที่ขอบระยะ · ได้ยินพร้อมกันสูงสุด 6 คน (ข้อจำกัดของเกม)${X.voice ? "" : ` · <span class="mic-off">เซิร์ฟนี้ไม่มีแชทเสียงของเกม (อัปเดต ArcaneMP)</span>`}</div></div>`;
  }
  // v1.11.0 ความดังเสียงคนอื่นที่ผู้เล่นได้ยิน (ค่าเริ่มต้นทั้งเซิร์ฟ)
  function volCard() {
    const [lo, hi] = X.volLimits || [1, 4], v = volDraft !== null ? volDraft : Number(X.volume) || 4;
    return `<div class="mic-card"><div class="mic-h">🔊 ความดังเสียง (ค่าเริ่มต้นของทุกคน)</div>
      <div class="mic-row"><span>ดังกว่าปกติ</span><input type="range" id="mic-vol" min="${lo}" max="${hi}" step="0.1" value="${v}"><b id="mic-vol-v">${v} เท่า</b></div>
      <div class="mic-acts"><button class="btn p" data-mic="volSave">💾 บันทึก</button><button class="btn" data-mic="volReset">↩ ค่าเริ่มต้น (${X.volDefault || 4} เท่า)</button></div>
      <div class="mic-mu" style="margin-top:6px">1 = ปกติของเกม · 4 = ดังสุด · ผู้เล่นปรับเองได้ด้วย /micvol 1–4 (ตั้งเองอยู่ ${Number(X.volOwn) || 0} ตัวละคร ไม่โดนค่านี้เปลี่ยน)</div></div>`;
  }
  const FX_TH = { smoke: "💨 ควัน", magic: "✨ เวทมนตร์", ambient: "🍃 บรรยากาศ", weather: "🌧️ อากาศ", fire: "🔥 ไฟ", water: "💧 น้ำ", explosions: "💥 ระเบิด" };
  function fxOptions(sel, i) {
    const list = X.fx || [];
    const cats = [...new Set(list.map((x) => x.cat))];
    const known = !sel || list.some((x) => x.path === sel);
    return `<option value="">(อัตโนมัติ: หาควัน${AUTO_TH[i] || ""} ไม่เอาควันดำ)</option>${known ? "" : `<option value="${esc(sel)}" selected>${esc(sel.split("/").pop().split(".")[0])}</option>`}`
      + cats.map((c) => `<optgroup label="${esc(FX_TH[c] || c || "อื่นๆ")}">${list.filter((x) => x.cat === c).map((x) => `<option value="${esc(x.path)}"${x.path === sel ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>`).join("");
  }
  function lookCard() {
    const L = lookDraft || X.look || {}, LL = X.lookLimits || {}, D = X.lookDefaults || {};
    const sl = (id, label, step, val, show) => { const [lo, hi] = LL[id] || [0, 1]; return `<div class="mic-row"><span>${label}</span><input type="range" id="mic-l-${id}" min="${lo}" max="${hi}" step="${step}" value="${val}"><b id="mic-l-${id}-v">${show(val)}</b></div>`; };
    const styles = (X.styles || []).map(([k, n]) => `<option value="${esc(k)}"${k === L.smoke ? " selected" : ""}>${esc(n)}${k === D.smoke ? " (ค่าเริ่มต้น)" : ""}</option>`).join("");
    const dirty = lookDraft && JSON.stringify(lookDraft) !== JSON.stringify(X.look);
    return `<div class="mic-card"><div class="mic-h">💨 วงไมค์ & ควัน (ขึ้นตอนผู้เล่นกด [ เห็นแค่คนที่กด)</div>
      <div class="mic-row sel"><span>เส้นวง</span><label><input type="checkbox" id="mic-l-line"${L.line !== false ? " checked" : ""}> มีเส้นวงบางๆ บนพื้น</label></div>
      ${sl("alpha", "ความเข้มเส้น", 0.05, L.alpha, (v) => `${Math.round(v * 100)}%`)}
      ${sl("seconds", "โชว์นาน", 0.5, L.seconds, (v) => `${v} วิ`)}
      <div class="mic-row sel"><span>สีเส้นวง</span><select id="mic-l-color"><option value="tier"${L.color !== "grey" ? " selected" : ""}>ตามระยะ (ฟ้า / ขาว / แดง)</option><option value="grey"${L.color === "grey" ? " selected" : ""}>เทาขาว</option></select></div>
      <div class="mic-row sel"><span>แบบควัน</span><select id="mic-l-smoke">${styles}</select></div>
      ${(L.smoke === "veil" || L.smoke === "soft") ? `${sl("strength", "ความเข้มม่าน", 0.05, L.strength, (v) => `${Math.round(v * 100)}%`)}
      ${sl("height", "ความสูงม่าน", 0.1, L.height, (v) => `${v} ม.`)}` : NAMES.map((n, i) => `<div class="mic-row sel"><span>ควัน${n}</span><select id="mic-l-fx${i}" data-search="1">${fxOptions(((L.fxs || [])[i]) || "", i)}</select></div>`).join("")}
      ${sl("size", (L.smoke === "veil" || L.smoke === "soft") ? "ความหนาริ้ว" : "ขนาดควัน", 0.1, L.size, (v) => `×${v}`)}
      ${sl("lift", "ความสูงควัน", 5, L.lift, (v) => `${v > 0 ? "+" : ""}${v} ซม.`)}
      <div class="mic-row sel"><span>ลองระยะ</span><select id="mic-l-tier">${NAMES.map((n, i) => `<option value="${i}"${i === pvTier ? " selected" : ""}>${n} ${fmt(X.ranges[KEYS[i]] || 0)}</option>`).join("")}</select></div>
      <div class="mic-acts"><button class="btn" data-mic="preview">▶ ลองดู (ปิดเมนูแล้วดูรอบตัว)</button><button class="btn p" data-mic="lookSave">💾 บันทึก${dirty ? " *" : ""}</button><button class="btn" data-mic="lookReset">↩ ค่าเริ่มต้น</button></div>
      <div class="mic-mu" style="margin-top:6px">เกมเปลี่ยนสีควันไม่ได้ · อัตโนมัติ = ควันไอน้ำสีขาว (Steam Puff) · ${(X.fx || []).length ? `ควันในเกม ${(X.fx || []).length} แบบ` : `<span class="mic-off">ยังไม่มีรายชื่อควันของเกม · ออกเกมแล้วเข้าใหม่ด้วยตัวแอดมิน แล้วเปิดเมนูนี้อีกครั้ง (ระหว่างนี้ใช้แบบอัตโนมัติ = ควันขาว)</span>`} · ความสูงติดลบ = ต่ำลงใกล้พื้น</div></div>`;
  }
  function readLook() {
    const base = lookDraft || X.look || {}, out = { ...base };
    const el = (id) => document.getElementById(`mic-l-${id}`);
    for (const id of LOOK_IDS) {
      const e = el(id); if (!e) continue;
      out[id] = id === "line" ? !!e.checked : ["color", "smoke", "fx"].includes(id) ? String(e.value) : Number(e.value);
    }
    const fxs = [0, 1, 2].map((i) => { const e = el(`fx${i}`); return e ? String(e.value) : ((base.fxs || [])[i] || ""); });
    out.fxs = fxs; delete out.fx;
    const t = el("tier"); if (t) pvTier = Number(t.value) || 0;
    return out;
  }
  function onlineCard() {
    const body = (X.online || []).map((p) => `<tr><td><span class="mic-dot${p.talking ? " on" : ""}"></span>[${esc(p.sid)}] ${esc(p.name)}${SX.sub ? SX.sub(p.sub) : ""}</td>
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
    const body = list.map((p) => `<tr><td>${esc(p.name)}${SX.sub ? SX.sub(p.sub) : ""}</td><td class="mic-mu">${p.mutedBy ? `ใบ้โดย ${esc(p.mutedBy)}` : ""}</td>
      <td><button class="btn sm" data-mic="mute" data-key="${esc(p.key)}" data-on="0" data-name="${esc(p.name)}">🔊 เลิกใบ้</button></td></tr>`).join("");
    return `<div class="mic-card"><div class="mic-h">🔇 ใบ้ไว้ (ออฟไลน์อยู่) ${list.length} คน</div><table class="mic-t">${body}</table></div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="mic">${rangesCard()}${volCard()}${lookCard()}${onlineCard()}${offCard()}</div>`;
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
    if (a === "volSave") { const el = document.getElementById("mic-vol"); volDraft = null; act("volume", { volume: el ? Number(el.value) : X.volume }); return true; }
    if (a === "volReset") { volDraft = null; act("volume", { volume: X.volDefault || 4 }); return true; }
    if (a === "preview") { lookDraft = readLook(); act("preview", { look: lookDraft, tier: pvTier }); return true; }
    if (a === "lookSave") { const l = readLook(); lookDraft = null; act("look", l); return true; }
    if (a === "lookReset") { SX.askText("คืนค่าเริ่มต้น", "ตั้งวงไมค์กลับเป็นค่าเริ่มต้น (ม่านควันสีตามวง · เส้นวงสีตามระยะ)?", null, () => { lookDraft = null; act("lookReset", {}); }, { ok: "คืนค่า" }); return true; }
    if (a === "mute") {
      const on = d.on === "1";
      if (on) SX.askText("ใบ้ผู้เล่น", `ใบ้ ${d.name}? ไม่มีใครได้ยินเสียงจนกว่าจะเลิกใบ้ (เข้าเกมใหม่ก็ยังโดน)`, null, () => act("mute", { key: d.key, on: true }), { ok: "🔇 ใบ้", danger: true });
      else act("mute", { key: d.key, on: false });
      return true;
    }
    return false;
  }
  const SHOW = { alpha: (v) => `${Math.round(v * 100)}%`, seconds: (v) => `${v} วิ`, size: (v) => `×${v}`, lift: (v) => `${v > 0 ? "+" : ""}${v} ซม.`, strength: (v) => `${Math.round(v * 100)}%`, height: (v) => `${v} ม.` };
  function lookInput(t) {
    const m = /^mic-l-([a-z]+[0-2]?)$/.exec((t && t.id) || "");
    if (!m || !X) return false;
    lookDraft = readLook();
    const v = document.getElementById(`${t.id}-v`); if (v && SHOW[m[1]]) v.textContent = SHOW[m[1]](Number(t.value));
    return true;
  }
  function input(e) {
    const t = e.target;
    if (lookInput(t)) return true;
    if (t && X && t.id === "mic-vol") { volDraft = Number(t.value); const b = document.getElementById("mic-vol-v"); if (b) b.textContent = `${volDraft} เท่า`; return true; }
    if (!t || !X || !/^mic-(whisper|normal|shout)$/.test(t.id || "")) return false;
    draft = readDraft();
    const v = document.getElementById(`${t.id}-v`); if (v) v.textContent = fmt(t.value);
    return true;
  }
  SX.registerPage(ID, { render, click, input, change: (e) => { const ok = lookInput(e.target); if (ok && e.target.id === "mic-l-smoke" && typeof SX.renderAll === "function") SX.renderAll(); return ok; }, data(d) { X = d; return true; } });
})();
