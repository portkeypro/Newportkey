// =====================================================================
// Portkey_Skills v1.10.0: หน้า 📜 สกิล ในเมนู ADMIN (sixski-admin v1.9.0+) · v1.21.0 ให้ / ถอน / แจกคัมภีร์ย้ายไปหน้าผู้เล่น (ปุ่ม ✨ สกิล)
// =====================================================================
(() => {
  const ID = "skills";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null;
  const P = (k) => !!(X && X.perms && X.perms[k]);

  const yearText = (y) => (y > 7 ? " · จบแล้ว" : y ? ` · ปี ${y}` : "");
  const imgOf = (v) => (/^(https?:|\/|data:|fw:)/.test(v) ? v : typeof window.PKBagImg === "function" ? window.PKBagImg(v) : `/Portkey_Bag/ui/${v}`);
  const pic = (v, emo) => (v ? `<img class="sk-img" src="${esc(imgOf(v))}" alt="">` : `<span class="ic">${emo}</span>`);

  const spellSub = (s) => `${esc(s.th)}${s.forbidden ? " · ☠️ ต้องห้าม" : ""}${s.always ? " · เกมคุมเอง มีตลอด" : s.starter ? " · คาถาเริ่มต้น" : ""}`;
  const talentSub = (t) => `${esc(t.th)} · Lv ${t.lv}+${t.needs ? ` · ต้องมี ${esc((X.spells.find((s) => s.key === t.needs) || {}).en || t.needs)}` : ""}`;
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
    return `<div class="sk">${P("skillsSettings") ? settingsTab() : `<div class="empty">ให้ ถอน และแจกคัมภีร์: กดชื่อในหน้าผู้เล่น › ⋯ › ✨ สกิล</div>`}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-sk]"); if (!el) return false;
    const d = el.dataset, a = d.sk;
    if (a === "starter") { if (el.disabled) return true; act("starter", { key: d.k, on: !el.classList.contains("on") }); return true; }
    if (a === "num") { const n = NUM.find((x) => x[0] === d.k); SX.askText(n[2], n[3], String(X.nums[d.k]), (v) => act("num", { key: d.k, value: v }), { ok: "บันทึก" }); return true; }
    if (a === "tlv") { const t = X.talents.find((x) => x.key === d.k); SX.askText(t.en, "ต้องเลเวลเท่าไหร่ถึงเรียนได้", String(t.lv), (v) => act("talentLv", { key: d.k, value: v }), { ok: "บันทึก" }); return true; }
    if (a === "tmana") { const t = X.talents.find((x) => x.key === d.k); SX.askText(t.en, `ใช้มานาครั้งละเท่าไหร่ · 0 = ไม่หัก · เว้นว่าง = ใช้ค่ากลาง (${(X.nums || {}).talentMana})`, String(t.mana), (v) => act("talentMana", { key: d.k, value: v }), { ok: "บันทึก" }); return true; }
    if (a === "zero") { act("zeroPoints", { on: !el.classList.contains("on") }); return true; }
    return true;
  }
  // v1.21.0 หน้าต่าง ✨ สกิล ในหน้าผู้เล่น (sixski-admin 1.35.0+ วาดกรอบและส่งปุ่มให้)
  let kind = "spell", find = "";
  const who = {
    title: "✨ สกิล", wide: true,
    render(w, d) {
      if (!w.loaded) return `<div class="empty">ผู้เล่นยังโหลดตัวละครไม่เสร็จ</div>`;
      const sp = kind === "spell", all = sp ? d.spells : d.talents, own = new Set(sp ? w.spells : w.talents), inBag = new Set((sp ? w.bagSpells : w.bagTalents) || []), q = find.trim().toLowerCase();
      const grant = !!d.perms.skillsGrant, scroll = !!d.perms.skillsScroll && d.bag;
      const line = (x) => {
        const has = own.has(x.key), fixed = sp && (x.always || x.starter);
        const st = has ? `<b class="adm-wh-ok">เรียนแล้ว</b>` : inBag.has(x.key) ? "มีคัมภีร์ในกระเป๋า ยังไม่กดเรียน" : "ยังไม่มี";
        return `<div class="adm-wh-l">${x.img ? `<img src="${esc(imgOf(x.img))}" alt="">` : `<i>${sp ? (x.forbidden ? "☠️" : "🪄") : "📘"}</i>`}<span><b>${esc(x.en)}</b><small>${sp ? spellSub(x) : talentSub(x)} · ${st}</small></span>${scroll && !has && (!sp || x.scroll) ? `<button class="s" data-wh="scroll|${esc(x.key)}">📜 ให้คัมภีร์</button>` : ""}${grant && !fixed ? `<button class="s${has ? " dg" : ""}" data-wh="set|${esc(x.key)}|${has ? 0 : 1}">${has ? "ถอน" : "ให้เลย"}</button>` : ""}</div>`;
      };
      const body = Object.entries(sp ? d.spellCats : d.talentCats).map(([cat, label]) => {
        const l = all.filter((x) => x.cat === cat && (!q || `${x.en} ${x.th}`.toLowerCase().includes(q))); if (!l.length) return "";
        return `<div class="adm-wh-h"><span>${esc(label)}</span>${grant && !q ? `<button class="s" data-wh="bulk|${esc(cat)}|1" data-ask="กดอีกครั้งเพื่อให้">ให้ทั้งหมวด</button><button class="s dg" data-wh="bulk|${esc(cat)}|0" data-ask="กดอีกครั้งเพื่อถอน">ถอนทั้งหมวด</button>` : ""}</div>${l.map(line).join("")}`;
      }).join("");
      return `<div class="adm-wh-i">${w.lv != null ? `เลเวล <b>${w.lv}</b>` : ""}${yearText(w.year)} · คาถา <b>${w.spells.length}</b> / ${d.spells.length} · Talent <b>${w.talents.length}</b> / ${d.talents.length}${w.staff && sp ? "<br>คนนี้เป็นแอดมิน ใช้ได้ทุกคาถาอยู่แล้ว รายการนี้คือที่ตัวละครเรียนไว้" : ""}</div>
        <div class="adm-wh-a"><button class="${sp ? "on" : ""}" data-wh="kind|spell">🪄 คาถา</button><button class="${sp ? "" : "on"}" data-wh="kind|talent">📘 Talent</button><input id="sk-w-q" class="in" style="flex:1" placeholder="🔍 ค้นหา" value="${esc(find)}" autocomplete="off"></div>
        ${scroll ? `<div class="adm-wh-a" style="margin-top:8px"><small>${sp ? "ให้คัมภีร์ที่ยังขาด" : "ให้คัมภีร์ที่เลเวลถึงแล้ว"}</small><button class="s" data-wh="missing|1" data-ask="กดอีกครั้งเพื่อให้">ปี 1</button><button class="s" data-wh="missing|0" data-ask="กดอีกครั้งเพื่อให้">ปี 2 ถึงปี 7</button></div>` : ""}${body || `<div class="empty">ไม่พบ</div>`}`;
    },
    input(el) { if (el.id !== "sk-w-q") return false; find = el.value; return true; },
    act(k, v, w) {
      if (k === "kind") { kind = v[0]; return true; }
      if (k === "set") act("set", { sid: w.sid, kind, key: v[0], on: v[1] === "1" });
      else if (k === "scroll") act("scroll", { sid: w.sid, kind, key: v[0], count: 1 });
      else if (k === "bulk") act("bulk", { sid: w.sid, kind, cat: v[0], on: v[1] === "1" });
      else if (k === "missing") act("scrollMissing", { sid: w.sid, kind, y1: v[0] === "1" });
      return undefined;
    },
  };
  SX.registerPage(ID, { render, click, who, data(d) { X = d; return true; } });
})();
