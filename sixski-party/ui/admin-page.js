// =====================================================================
// sixski-party v1.1.0: หน้า 👥 ปาร์ตี้ ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 👥 ปาร์ตี้ตอนนี้ (ยุบ / เตะ) · ⚙️ ตั้งค่า (จำนวนคนสูงสุด อยู่บนสุด)
// =====================================================================
(() => {
  const ID = "party";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "list";
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const askNum = (title, cur, unit, lo, hi, fn) => SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });
  function tabs() {
    const T = [["list", "👥 ปาร์ตี้ตอนนี้", P("partyManage")], ["set", "⚙️ ตั้งค่า", P("partySettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "list";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pp="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function listTab() {
    const head = `<div class="pp-tip">ออนไลน์ ${X.online} คน · อยู่ในปาร์ตี้ ${X.inParty} คน · ปาร์ตี้ละไม่เกิน <b>${X.max}</b> คน</div>`;
    if (!X.parties.length) return head + `<div class="empty">ยังไม่มีปาร์ตี้</div>`;
    return head + X.parties.map((p) => `<div class="pp-card">
      <div class="pp-ch"><b>👑 ${esc((p.members.find((m) => m.leader) || {}).name || "?")}</b><span class="pp-mu">${p.share && p.share.loot === false ? "🎁 ไม่แบ่ง" : "🎁 แบ่ง"} · ${p.share && p.share.exp === false ? "✨ ไม่แบ่ง" : "✨ แบ่ง"}</span><span class="pp-bp">${p.members.length}/${X.max}</span><span class="pp-mu">${p.age} นาที</span><button class="btn sm d" data-pp="disband" data-id="${p.id}">ยุบ</button></div>
      ${p.members.map((m) => `<div class="pp-m"><span>${m.leader ? "👑" : "🧙"} ${esc(m.name)}</span><div class="pp-hp"><i style="width:${m.hp == null ? 100 : m.hp}%"></i></div>${m.leader ? "" : `<button class="btn sm" data-pp="kick" data-id="${p.id}" data-m="${m.id}">เตะ</button>`}</div>`).join("")}
    </div>`).join("");
  }
  function setTab() {
    const s = X.settings, r = (k, i, a, b, v) => SX.row(`data-pp="set" data-v="${k}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${v}</span><span class="ch">›</span>`);
    const sw = (k, i, a, b, on) => SX.row("", `<span class="ic">${i}</span>`, a, b, SX.sw(on, `data-pp="sw" data-v="${k}"`), false);
    return `${!X.pvp ? `<div class="pp-warn">⚠️ เซิร์ฟไม่มี Pvp.setPair · กันตีเพื่อนจะไม่ทำงาน</div>` : ""}
      <div class="sec h">👥 ปาร์ตี้</div>
      ${r("maxSize", "👥", "จำนวนคนสูงสุดต่อปาร์ตี้", "2–20 คน", `${s.maxSize} คน`)}
      ${r("inviteSec", "✉️", "เวลาตอบคำชวน", "", `${s.inviteSec} วิ`)}
      ${r("nearM", "📡", "ระยะ \"คนใกล้ ๆ\" ในหน้าต่างชวน", "", `${s.nearM} ม.`)}
      ${r("key", "⌨️", "ปุ่มเปิดหน้าต่างปาร์ตี้", "เปลี่ยนแล้วมีผลทันที · ระวังชนกับปุ่มของระบบอื่น", String(s.key || "l").toUpperCase())}
      <div class="sec h">⚔️ ดันเจียน (sixski-dungeon v1.2.0+)</div>
      ${r("shareM", "🎯", "ระยะได้ส่วนแบ่ง", "สมาชิกห่างมอนไม่เกินนี้ = ได้ EXP หารเท่า + เก็บของดรอปของปาร์ตี้ได้", `${s.shareM} ม.`)}
      ${sw("shareLoot", "🎁", "ค่าเริ่ม: แบ่งของดรอป", "ปาร์ตี้ใหม่ · เปิด = ใครเก็บได้ สุ่มเข้ากระเป๋าคนในปาร์ตี้ที่อยู่ใกล้ · หัวหน้าเปลี่ยนเองได้", s.shareLoot !== false)}
      ${sw("shareExp", "✨", "ค่าเริ่ม: แบ่ง EXP", "ปาร์ตี้ใหม่ · เปิด = หารเท่าทุกคนที่อยู่ใกล้ · ปิด = ได้ตามดาเมจที่ตีเอง", s.shareExp !== false)}
      ${sw("noFriendlyFire", "🛡", "กันตีเพื่อนในปาร์ตี้", "ใช้เมื่อเซิร์ฟเปิด PvP", s.noFriendlyFire !== false)}
      <div class="sec h">🖥 บนจอ</div>
      ${sw("barOn", "📋", "แถบสมาชิกมุมซ้าย", "ชื่อ + หลอดเลือด", s.barOn !== false)}
      ${sw("overhead", "🏷", "ชื่อลอยบนหัวสมาชิก", "เห็นเฉพาะคนในปาร์ตี้เดียวกัน", s.overhead !== false)}
      ${r("overheadM", "👁", "ระยะเห็นชื่อลอย", "10–1000 ม. · ใกล้สุดระยะชื่อจะค่อย ๆ จาง", `${s.overheadM} ม.`)}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "ปาร์ตี้"</div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="ppg">${tabs()}${tab === "set" ? setTab() : listTab()}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-pp]");
    if (!el || el.disabled) return !!e.target.closest(".ppg");
    const d = el.dataset, a = d.pp;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "disband") { SX.askText("ยุบปาร์ตี้", "สมาชิกทุกคนจะออกจากปาร์ตี้", null, () => act("disband", { id: Number(d.id) }), { ok: "ยุบ", danger: true }); return true; }
    if (a === "kick") { act("kick", { id: Number(d.id), member: Number(d.m) }); return true; }
    if (a === "sw") { act("settings", { [d.v]: X.settings[d.v] === false }); return true; }
    if (a === "set") {
      const s = X.settings, k = d.v;
      if (k === "key") { SX.askText("ปุ่มเปิดหน้าต่างปาร์ตี้", "ตัวอักษรหรือตัวเลข เช่น l, o, f6 · ระวังชนกับปุ่มของระบบอื่น", String(s.key || "l"), (t) => { if (!t) return false; act("settings", { key: t }); }, { value: String(s.key || "l"), max: 3, ok: "บันทึก" }); return true; }
      const map = { maxSize: ["จำนวนคนสูงสุดต่อปาร์ตี้", 2, 20, "คน"], inviteSec: ["เวลาตอบคำชวน", 5, 300, "วินาที"], nearM: ["ระยะคนใกล้ ๆ", 5, 2000, "เมตร"], shareM: ["ระยะได้ส่วนแบ่ง", 1, 2000, "เมตร"], overheadM: ["ระยะเห็นชื่อลอย", 10, 1000, "เมตร"] };
      if (map[k]) { const [t, lo, hi, u] = map[k]; askNum(t, s[k], u, lo, hi, (n) => act("settings", { [k]: n })); }
      return true;
    }
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
