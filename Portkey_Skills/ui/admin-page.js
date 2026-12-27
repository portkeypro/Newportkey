// =====================================================================
// Portkey_Skills v1.10.0: หน้า 📜 สกิล ในเมนู ADMIN (sixski-admin v1.9.0+)
// แท็บ: 👥 ผู้เล่น (ให้ / ถอน สกิล) · 📜 แจกคัมภีร์ (แยก ปี 1 / ปี 2 ถึงปี 7) · ⚙️ ตั้งค่า
// =====================================================================
(() => {
  const ID = "skills";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "players", sid = null, kind = "spell";
  const P = (k) => !!(X && X.perms && X.perms[k]);

  const yearText = (y) => (y > 7 ? " · จบแล้ว" : y ? ` · ปี ${y}` : "");
  const GROUPS = [["ปี 1", true], ["ปี 2 ถึงปี 7", false]];
  const imgOf = (v) => (/^(https?:|\/|data:|fw:)/.test(v) ? v : typeof window.PKBagImg === "function" ? window.PKBagImg(v) : `/Portkey_Bag/ui/${v}`);
  const pic = (v, emo) => (v ? `<img class="sk-img" src="${esc(imgOf(v))}" alt="">` : `<span class="ic">${emo}</span>`);

  function tabs() {
    const T = [["players", "👥 ผู้เล่น", P("skillsGrant")], ["scroll", "📜 แจกคัมภีร์", P("skillsScroll")], ["settings", "⚙️ ตั้งค่า", P("skillsSettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "players";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-sk="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function playerPicker() {
    const rows = X.players.map((p) => `<span class="sk-chip${String(p.sid) === String(sid) ? " on" : ""}" data-sk="pick" data-v="${esc(p.sid)}">[${esc(p.sid)}] ${esc(p.char || p.name)}${yearText(p.year)}${p.lv != null ? ` · Lv ${p.lv}` : ""}${SX.sub ? SX.sub(p.sub) : ""}</span>`).join("");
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
      body = `${T.staff && kind === "spell" ? `<div class="sk-tip">คนนี้เป็นแอดมิน ใช้ได้ทุกคาถาอยู่แล้ว · รายการด้านล่างคือที่เรียนไว้ในตัวละคร</div>` : ""}<div class="sec">${esc(T.char || T.name)}${yearText(T.year)}${T.lv != null ? ` · Lv ${T.lv}` : ""} · คาถา ${T.spells.length}/${X.spells.length} · Talent ${T.talents.length}/${X.talents.length}</div>${kindPicker()}`;
      for (const [cat, label] of Object.entries(cats)) {
        const items = list.filter((x) => x.cat === cat); if (!items.length) continue;
        body += `<div class="sec h"><span class="grow">${esc(label)}</span><button class="btn sm" data-sk="bulk" data-cat="${cat}" data-on="1">ให้ทั้งหมวด</button><button class="btn sm d" data-sk="bulk" data-cat="${cat}" data-on="0">ถอนทั้งหมวด</button></div>`;
        body += items.map((x) => {
          const fixed = kind === "spell" && (x.always || x.starter);
          return SX.row("", pic(x.img, kind === "spell" ? (x.forbidden ? "☠️" : "🪄") : "📘"), esc(x.en), kind === "spell" ? spellSub(x) : talentSub(x),
            SX.sw(own.has(x.key), `data-sk="set" data-k="${esc(x.key)}"`, fixed), false);
        }).join("");
      }
    } else body = `<div class="empty">เลือกผู้เล่นด้านบนก่อน</div>`;
    return `${playerPicker()}${body}`;
  }
  function scrollTab() {
    if (!X.bag) return `<div class="sk-warn">⚠️ ไม่พบ Portkey_Bag v1.3.1+ · แจกคัมภีร์ไม่ได้</div>`;
    const T = X.target, sp = kind === "spell";
    let rows = "";
    if (T && T.loaded) for (const [label, y1] of GROUPS) {
      const own = new Set(sp ? T.spells : T.talents), inBag = new Set((sp ? T.bagSpells : T.bagTalents) || []);
      const items = (sp ? X.spells.filter((s) => s.scroll) : X.talents.slice().sort((a, b) => a.lv - b.lv)).filter((x) => !!x.y1 === y1); if (!items.length) continue;
      rows += `<div class="sec h"><span class="grow">คัมภีร์${sp ? "คาถา" : " Talent"} ${label} (เรียนแล้ว ${items.filter((x) => own.has(x.key)).length} / ${items.length})</span><button class="btn sm p" data-sk="missing" data-y1="${y1 ? 1 : 0}">${sp ? "ให้คัมภีร์ที่ยังขาดทั้งหมด" : "ให้คัมภีร์ที่เลเวลถึงแล้ว"}</button></div>`;
      rows += items.map((x) => {
        const st = own.has(x.key) ? `<span class="sk-ok">เรียนแล้ว</span>` : inBag.has(x.key) ? `<span class="sk-bag">มีคัมภีร์ในกระเป๋า ยังไม่กดเรียน</span>` : "ยังไม่มี";
        const btn = own.has(x.key) ? (P("skillsGrant") && !x.starter ? `<button class="btn sm d" data-sk="take" data-k="${esc(x.key)}">ถอน</button>` : "") : `<button class="btn sm" data-sk="give" data-k="${esc(x.key)}">ให้คัมภีร์</button>`;
        return SX.row("", pic(x.scrollImg, sp ? (x.forbidden ? "☠️" : "📜") : "📘"), esc(x.en) + (x.key === "stupefy" ? " + Basic Cast" : ""), `${sp ? spellSub(x) : talentSub(x)} · ${st}`, btn, false);
      }).join("");
    }
    return `${playerPicker()}${kindPicker()}
      <div class="sk-tip">ผู้เล่นเปิดกระเป๋า F5 › คลิกขวาคัมภีร์ › 📖 เรียน · ปี 1 เรียนได้เฉพาะของปี 1 · Talent ต้องถึงเลเวลก่อน · ย้ายชั้นปี / เปลี่ยนรูป: กด T เปิดสมุดคาถา (เฉพาะ Head_Admin)</div>
      ${!T ? `<div class="empty">เลือกผู้เล่นด้านบนก่อน</div>` : T.loaded ? rows : `<div class="empty">ผู้เล่นยังโหลดตัวละครไม่เสร็จ</div>`}`;
  }
  const NUM = [["y1Cap", "🎓", "เลเวลตันของปี 1", "0 = ไม่จำกัด", ""], ["healPct1", "🧪", "Wiggenweld Potency I", "ยาเพิ่มเลือดแรงขึ้นกี่ %", "%"], ["healPct2", "🧪", "Wiggenweld Potency II", "ใช้แทนขั้น I ไม่บวกซ้อน", "%"],
    ["manaGain", "🛡️", "Protego Mana: มานาที่ได้", "ต่อการร่าย Protego 1 ครั้ง", "มานา"], ["manaCd", "⏱️", "Protego Mana: เวลาพัก", "ได้มานาอีกครั้งหลังกี่วินาที", "วิ"],
    ["talentMana", "💧", "Talent ใช้มานา (ค่ากลาง)", "หักทุกครั้งที่ใช้ Talent · 0 = ไม่หัก · ตั้งแยกทีละอันได้ด้านล่าง", "มานา"]];
  function settingsTab() {
    const rows = X.spells.filter((s) => !s.always).map((s) => SX.row("", `<span class="ic">${s.forbidden ? "☠️" : "🪄"}</span>`, esc(s.en), esc(s.th) + (s.key === "stupefy" ? " · ได้ Basic Cast ด้วย" : ""),
      SX.sw(s.starter, `data-sk="starter" data-k="${esc(s.key)}"`), false)).join("");
    return `<div class="sec h">ตั้งค่า</div>
      ${SX.row("", `<span class="ic">0️⃣</span>`, "ตั้งแต้ม Talent ของเกมเป็น 0", "เปิด = ผู้เล่นกด Talent ในเมนูเกมเองไม่ได้ ได้จากแอดมิน / คัมภีร์เท่านั้น", SX.sw(X.zeroTalentPoints, `data-sk="zero"`), false)}
      ${NUM.map(([k, ic, name, sub, unit]) => SX.row("", `<span class="ic">${ic}</span>`, name, sub, `<button class="btn sm" data-sk="num" data-k="${k}">${esc((X.nums || {})[k])} ${unit} ✏️</button>`, false)).join("")}
      <div class="sec h">เลเวลและมานาของ Talent (กดเพื่อแก้)</div>${X.talents.slice().sort((a, b) => a.lv - b.lv).map((t) => SX.row("", pic(t.img, "📘"), esc(t.en), `${esc(t.th)} · ${t.y1 ? "ปี 1" : "ปี 2 ถึงปี 7"}`, `${t.mana == null ? "" : `<button class="btn sm" data-sk="tmana" data-k="${esc(t.key)}">💧 ${t.mana}${t.manaOwn ? "" : " (ค่ากลาง)"} ✏️</button> `}<button class="btn sm" data-sk="tlv" data-k="${esc(t.key)}">เลเวล ${t.lv} ✏️</button>`, false)).join("")}
      <div class="sec h">คาถาเริ่มต้น (ทุกตัวละครมีตั้งแต่แรก ไม่ต้องใช้คัมภีร์)</div>${rows}`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="sk">${tabs()}${tab === "scroll" ? scrollTab() : tab === "settings" ? settingsTab() : playersTab()}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-sk]"); if (!el) return false;
    const d = el.dataset, a = d.sk;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "pick") { sid = d.v; SX.get(ID); return true; }
    if (a === "kind") { kind = d.v; SX.renderAll(); return true; }
    if (a === "set") { if (el.disabled) return true; act("set", { sid, kind, key: d.k, on: !el.classList.contains("on") }); return true; }
    if (a === "bulk") {
      const on = d.on === "1";
      SX.askText(on ? "ให้ทั้งหมวด" : "ถอนทั้งหมวด", `${on ? "ให้" : "ถอน"}${kind === "spell" ? "คาถา" : " Talent"} ทั้งหมวดนี้?`, null, () => act("bulk", { sid, kind, cat: d.cat, on }), { ok: on ? "ให้" : "ถอน", danger: !on });
      return true;
    }
    if (a === "give") { act("scroll", { sid, kind, key: d.k, count: 1 }); return true; }
    if (a === "starter") { if (el.disabled) return true; act("starter", { key: d.k, on: !el.classList.contains("on") }); return true; }
    if (a === "take") { act("set", { sid, kind, key: d.k, on: false }); return true; }
    if (a === "missing") { act("scrollMissing", { sid, kind, y1: d.y1 === "1" }); return true; }
    if (a === "num") { const n = NUM.find((x) => x[0] === d.k); SX.askText(n[2], n[3], String(X.nums[d.k]), (v) => act("num", { key: d.k, value: v }), { ok: "บันทึก" }); return true; }
    if (a === "tlv") { const t = X.talents.find((x) => x.key === d.k); SX.askText(t.en, "ต้องเลเวลเท่าไหร่ถึงเรียนได้", String(t.lv), (v) => act("talentLv", { key: d.k, value: v }), { ok: "บันทึก" }); return true; }
    if (a === "tmana") { const t = X.talents.find((x) => x.key === d.k); SX.askText(t.en, `ใช้มานาครั้งละเท่าไหร่ · 0 = ไม่หัก · เว้นว่าง = ใช้ค่ากลาง (${(X.nums || {}).talentMana})`, String(t.mana), (v) => act("talentMana", { key: d.k, value: v }), { ok: "บันทึก" }); return true; }
    if (a === "zero") { act("zeroPoints", { on: !el.classList.contains("on") }); return true; }
    return true;
  }
  SX.registerPage(ID, { render, click, opts: () => (sid != null ? { sid } : {}), data(d) { X = d; return true; } });
})();
