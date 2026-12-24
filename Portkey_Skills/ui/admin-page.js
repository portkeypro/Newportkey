// =====================================================================
// Portkey_Skills v1.0.0: หน้า 📜 สกิล ในเมนู ADMIN (sixski-admin v1.9.0+)
// แท็บ: 👥 ผู้เล่น (ให้ / ถอน สกิล) · 📜 คัมภีร์ (แจกคัมภีร์) · ⚙️ ตั้งค่า (คาถาเริ่มต้น)
// =====================================================================
(() => {
  const ID = "skills";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "players", sid = null, kind = "spell", count = 1;
  const P = (k) => !!(X && X.perms && X.perms[k]);

  function tabs() {
    const T = [["players", "👥 ผู้เล่น", P("skillsGrant")], ["scroll", "📜 คัมภีร์", P("skillsScroll") && !(SX.sees && SX.sees("give"))], ["settings", "⚙️ ตั้งค่า", P("skillsSettings")], ["snap", "💾 บันทึกค่า", !!(X && X.head)]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "players";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-sk="tab" data-v="${k}">${l}</button>`).join("")}</div>${SX.links && P("skillsScroll") ? SX.links([["give", "🎁 แจกคัมภีร์", "scroll"]]) : ""}`;
  }
  function playerPicker() {
    const rows = X.players.map((p) => `<span class="sk-chip${String(p.sid) === String(sid) ? " on" : ""}" data-sk="pick" data-v="${esc(p.sid)}">[${esc(p.sid)}] ${esc(p.char || p.name)}${p.lv != null ? ` · Lv ${p.lv}` : ""}</span>`).join("");
    return `<div class="sec h">เลือกผู้เล่นออนไลน์</div><div class="sk-chips">${rows || `<span class="mu">ไม่มีผู้เล่นออนไลน์</span>`}</div>`;
  }
  function kindPicker() {
    return `<div class="sk-chips"><span class="sk-chip${kind === "spell" ? " on" : ""}" data-sk="kind" data-v="spell">🪄 คาถา (${X.spells.length})</span><span class="sk-chip${kind === "talent" ? " on" : ""}" data-sk="kind" data-v="talent">📘 Talent (${X.talents.length})</span></div>`;
  }
  const spellSub = (s) => `${esc(s.th)}${s.forbidden ? " · ☠️ ต้องห้าม" : ""}${s.always ? " · เกมคุมเอง มีตลอด" : s.starter ? " · คาถาเริ่มต้น" : ""}`;
  const talentSub = (t) => `${esc(t.th)} · Lv ${t.lv}+${t.needs ? ` · ต้องมี ${esc((X.spells.find((s) => s.key === t.needs) || {}).en || t.needs)}` : ""}`;
  function playersTab() {
    const T = X.target;
    let body = "";
    if (sid && !T) body = `<div class="empty">ผู้เล่นออกไปแล้ว</div>`;
    else if (T && !T.loaded) body = `<div class="empty">ผู้เล่นยังโหลดตัวละครไม่เสร็จ</div>`;
    else if (T) {
      const own = new Set(kind === "spell" ? T.spells : T.talents);
      const cats = kind === "spell" ? X.spellCats : X.talentCats;
      const list = kind === "spell" ? X.spells : X.talents;
      body = `<div class="sec">${esc(T.char || T.name)}${T.lv != null ? ` · Lv ${T.lv}` : ""} · คาถา ${T.spells.length}/${X.spells.length} · Talent ${T.talents.length}/${X.talents.length}</div>${kindPicker()}`;
      for (const [cat, label] of Object.entries(cats)) {
        const items = list.filter((x) => x.cat === cat); if (!items.length) continue;
        body += `<div class="sec h"><span class="grow">${esc(label)}</span><button class="btn sm" data-sk="bulk" data-cat="${cat}" data-on="1">ให้ทั้งหมวด</button><button class="btn sm d" data-sk="bulk" data-cat="${cat}" data-on="0">ถอนทั้งหมวด</button></div>`;
        body += items.map((x) => {
          const fixed = kind === "spell" && (x.always || x.starter);
          return SX.row("", `<span class="ic">${kind === "spell" ? (x.forbidden ? "☠️" : "🪄") : "📘"}</span>`, esc(x.en), kind === "spell" ? spellSub(x) : talentSub(x),
            SX.sw(own.has(x.key), `data-sk="set" data-k="${esc(x.key)}"`, fixed), false);
        }).join("");
      }
    } else body = `<div class="empty">เลือกผู้เล่นด้านบนก่อน</div>`;
    return `${playerPicker()}${body}`;
  }
  function scrollTab() {
    if (!X.bag) return `<div class="sk-warn">⚠️ ไม่พบ Portkey_Bag v1.3.1+ · แจกคัมภีร์ไม่ได้</div>`;
    const T = X.target;
    const list = kind === "spell" ? X.spells.filter((s) => s.scroll) : X.talents;
    const cats = kind === "spell" ? X.spellCats : X.talentCats;
    let rows = "";
    for (const [cat, label] of Object.entries(cats)) {
      const items = list.filter((x) => x.cat === cat); if (!items.length) continue;
      rows += `<div class="sec h">${esc(label)}</div>` + items.map((x) => SX.row("", `<span class="ic">${kind === "spell" ? (x.forbidden ? "☠️" : "📜") : "📘"}</span>`, `คัมภีร์ ${esc(x.en)}`, kind === "spell" ? spellSub(x) : talentSub(x),
        T ? `<button class="btn sm" data-sk="give" data-k="${esc(x.key)}">ให้ x${count}</button>` : "", false)).join("");
    }
    return `${playerPicker()}${kindPicker()}
      <div class="sk-chips"><span class="mu">จำนวนต่อครั้ง</span><span class="sk-chip on" data-sk="n" data-v="-1">−</span><b>${count}</b><span class="sk-chip on" data-sk="n" data-v="1">＋</span></div>
      <div class="sk-tip">ผู้เล่นเปิดกระเป๋า F5 › คลิกขวาคัมภีร์ › 📖 เรียน · คัมภีร์ Talent ต้องถึงเลเวลก่อน · มีสกิลอยู่แล้ว = ใช้ไม่ได้ คัมภีร์ไม่หาย</div>
      ${T ? rows : `<div class="empty">เลือกผู้เล่นด้านบนก่อน</div>`}`;
  }
  function settingsTab() {
    const rows = X.spells.filter((s) => !s.always).map((s) => SX.row("", `<span class="ic">${s.forbidden ? "☠️" : "🪄"}</span>`, esc(s.en), esc(s.th) + (s.key === "stupefy" ? " · ต้องมีเสมอ (คู่กับร่ายพื้นฐาน)" : ""),
      SX.sw(s.starter, `data-sk="starter" data-k="${esc(s.key)}"`, s.key === "stupefy"), false)).join("");
    return `<div class="sec h">ตั้งค่า</div>
      ${SX.row("", `<span class="ic">0️⃣</span>`, "ตั้งแต้ม Talent ของเกมเป็น 0", "เปิด = ผู้เล่นกด Talent ในเมนูเกมเองไม่ได้ ได้จากแอดมิน / คัมภีร์เท่านั้น", SX.sw(X.zeroTalentPoints, `data-sk="zero"`), false)}
      <div class="sec h">คาถาเริ่มต้น (ทุกตัวละครมีตั้งแต่แรก)</div>${rows}`;
  }
  // v1.4.0 💾 บันทึกค่า / ↩️ คืนค่า (เฉพาะ Head_Admin)
  function snapTab() {
    const sn = X.snapshot;
    const when = sn ? new Date(sn.at).toLocaleString("th-TH") : "";
    return `<div class="sec h">💾 บันทึกค่า (เฉพาะ Head_Admin)</div>
      ${SX.row("", `<span class="ic">💾</span>`, "บันทึกค่าตอนนี้", "เก็บคาถา / Talent ของทุกตัวละคร + คาถาเริ่มต้น + ค่าตั้ง ไว้เป็นค่าที่ยืนยันแล้ว", `<button class="btn sm" data-sk="snapSave">บันทึก</button>`, false)}
      ${SX.row("", `<span class="ic">↩️</span>`, "คืนค่าตามที่บันทึกไว้", sn ? `บันทึกล่าสุด ${esc(when)} โดย ${esc(sn.by)} · ${sn.chars} ตัวละคร` : "ยังไม่มีค่าที่บันทึกไว้", sn ? `<button class="btn sm d" data-sk="snapRestore">คืนค่า</button>` : "", false)}`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="sk">${tabs()}${tab === "scroll" ? scrollTab() : tab === "settings" ? settingsTab() : tab === "snap" ? snapTab() : playersTab()}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-sk]"); if (!el) return false;
    const d = el.dataset, a = d.sk;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "pick") { sid = d.v; SX.get(ID); return true; }
    if (a === "kind") { kind = d.v; SX.renderAll(); return true; }
    if (a === "n") { count = Math.max(1, Math.min(10, count + Number(d.v))); SX.renderAll(); return true; }
    if (a === "set") { if (el.disabled) return true; act("set", { sid, kind, key: d.k, on: !el.classList.contains("on") }); return true; }
    if (a === "bulk") {
      const on = d.on === "1";
      SX.askText(on ? "ให้ทั้งหมวด" : "ถอนทั้งหมวด", `${on ? "ให้" : "ถอน"}${kind === "spell" ? "คาถา" : " Talent"} ทั้งหมวดนี้?`, null, () => act("bulk", { sid, kind, cat: d.cat, on }), { ok: on ? "ให้" : "ถอน", danger: !on });
      return true;
    }
    if (a === "give") { act("scroll", { sid, kind, key: d.k, count }); return true; }
    if (a === "starter") { if (el.disabled) return true; act("starter", { key: d.k, on: !el.classList.contains("on") }); return true; }
    if (a === "snapSave") { SX.askText("บันทึกค่า", "บันทึกค่าสกิลทั้งหมดตอนนี้ทับของเดิม?", null, () => act("snapSave", {}), { ok: "บันทึก" }); return true; }
    if (a === "snapRestore") { SX.askText("คืนค่า", "คืนค่าสกิลทุกตัวละครตามที่บันทึกไว้? ที่แก้หลังจากนั้นจะหายหมด", null, () => act("snapRestore", {}), { ok: "คืนค่า", danger: true }); return true; }
    if (a === "zero") { act("zeroPoints", { on: !el.classList.contains("on") }); return true; }
    return true;
  }
  SX.registerPage(ID, { render, click, opts: () => (sid != null ? { sid } : {}), data(d) { X = d; return true; } });
})();
