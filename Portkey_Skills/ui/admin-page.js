// =====================================================================
// Portkey_Skills v1.23.0: หน้า 📜 สกิล ในเมนู ADMIN (sixski-admin v1.9.0+) · v1.21.0 ให้ / ถอน / แจกคัมภีร์ย้ายไปหน้าผู้เล่น (ปุ่ม ✨ สกิล)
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

  const spellSub = (s) => `${esc(s.th)}${s.forbidden ? " · ☠️ ต้องห้าม" : ""}${s.always ? " · เกมคุมเอง มีตลอด" : s.starter ? " · คาถาเริ่มต้น" : ""}`;
  const talentSub = (t) => `${esc(t.th)} · Lv ${t.lv}+${t.needs ? ` · ต้องมี ${esc((X.spells.find((s) => s.key === t.needs) || {}).en || t.needs)}` : ""}`;
  // ---------- v1.23.0 แท็บ ตั้งค่า · คาถา · Talent (ชิ้นส่วนฟอร์มกลาง SX.form ของ sixski-admin 1.39.0) ----------
  const TABS = [["set", "ตั้งค่า"], ["spell", "คาถา"], ["talent", "Talent"]];
  const GROUPS = [["พื้นฐาน", ["essential"]], ["ควบคุม · ผลัก · ดึง", ["control", "force"]], ["โจมตี · ต้องห้าม", ["damage", "unforgivable"]], ["ใช้ทั่วไป", ["utility", "transfig"]]];
  let tab = "set", sg = 0, tg = "core";
  const yr = (y1) => (y1 ? "ปี 1" : "ปี 2-7");
  const year = (kind, x) => `<button class="sk-y${x.y1 ? " on" : ""}" data-sk="year" data-kind="${kind}" data-k="${esc(x.key)}" ${X.head ? `title="กดเพื่อย้ายไป${yr(!x.y1)}"` : "disabled"}>${yr(x.y1)}</button>`;
  const box = (sk, x, v, ph) => `<input class="in adm-fm-c sk-n" id="sk-${sk}-${esc(x.key)}" data-sk="${sk}" data-k="${esc(x.key)}" data-keep="no" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${esc(x.en)}" value="${v == null ? "" : esc(v)}" placeholder="${ph == null ? "" : esc(ph)}">`;
  const none = `<i class="sk-0">–</i>`;
  const icon = (kind, x) => (x.img ? `<img src="${esc(imgOf(x.img))}" alt="">` : `<i>${kind === "spell" ? "🪄" : "📘"}</i>`);
  function cols(list, heads, cells, kind) {
    const half = Math.ceil(list.length / 2), head = `<div class="sk-r h"><span></span><span></span>${heads.map((h) => `<span>${h}</span>`).join("")}</div>`;
    const col = (l) => (l.length ? `<div>${head}${l.map((x) => `<div class="sk-r" data-tip="${kind}|${esc(x.key)}">${icon(kind, x)}<span class="nm">${esc(x.en)}</span>${cells(x)}</div>`).join("")}</div>` : "");
    return `<div class="sk-g">${col(list.slice(0, half))}${col(list.slice(half))}</div>`;
  }
  const BODY = {
    set(f) {
      const n = (k, label, unit) => f.num(label, `id="sk-num-${k}" data-sk="num" data-k="${k}"`, (X.nums || {})[k], unit);
      return `<div class="adm-fm">${f.h("ทั่วไป")}${n("y1Cap", "ปี 1 เลเวลตันที่", "0 = ไม่จำกัด")}${f.tog("ล็อกแต้ม Talent ของเกม", 'data-sk="zero"', X.zeroTalentPoints)}${n("talentMana", "Talent ใช้มานา ค่ากลาง", "มานา")}
        ${f.h("Protego Mana")}${n("manaGain", "ร่าย Protego ได้มานา", "มานา")}${n("manaCd", "ได้อีกครั้งหลัง", "วินาที")}
        ${f.h("ยาเพิ่มเลือดแรงขึ้น")}${n("healPct1", "Wiggenweld Potency I", "%")}${n("healPct2", "Wiggenweld Potency II", "%")}</div>`;
    },
    spell(f) {
      const of = (g) => X.spells.filter((s) => g[1].includes(s.cat) && (!s.always || s.key === "basic_cast")), list = of(GROUPS[sg]);
      const other = sg === 3 && (X.otherMana || []).length ? `<div class="adm-fm">${f.h("คาถาอื่นที่เคยตั้งมานาไว้ · ลบตัวเลขออก = ใช้ค่ากลาง")}${X.otherMana.map((o) => f.num(esc(o.k), `data-sk="smana" data-k="other:${esc(o.k)}"`, o.v, "มานา")).join("")}</div>` : "";
      return `<div class="adm-fm-b sk-c">${GROUPS.map((g, i) => `<button data-sk="sg" data-k="${i}" class="${i === sg ? "on" : ""}">${g[0]} ${of(g).length}</button>`).join("")}</div>${X.manaCentral == null ? f.note("ตั้งมานาคาถาไม่ได้ ต้องใช้ sixski-hud v3.18.0 ขึ้นไป") : ""}
        ${cols(list, ["ชั้นปี", "มานา", "เริ่มต้น"], (s) => year("spell", s) + (s.canMana ? box("smana", s, s.mana, X.manaCentral) : none) + (s.always ? none : SX.sw(s.starter, `data-sk="starter" data-k="${esc(s.key)}" aria-label="คาถาเริ่มต้น ${esc(s.en)}"`)), "spell")}${other}`;
    },
    talent() {
      const of = (c) => X.talents.filter((t) => t.cat === c), short = { room: "Room" };
      return `<div class="adm-fm-b sk-c">${Object.entries(X.talentCats).map(([c, l]) => `<button data-sk="tg" data-k="${c}" class="${c === tg ? "on" : ""}">${short[c] || esc(l)} ${of(c).length}</button>`).join("")}</div>
        ${cols(of(tg).sort((a, b) => a.lv - b.lv), ["ชั้นปี", "เลเวล", "มานา"], (t) => year("talent", t) + box("tlv", t, t.lv) + (t.mana == null ? none : box("tmana", t, t.manaOwn ? t.mana : null, (X.nums || {}).talentMana)), "talent")}`;
    },
  };
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (!P("skillsSettings")) return `<div class="empty">ให้ ถอน และแจกคัมภีร์: กดชื่อในหน้าผู้เล่น › ✨ สกิล</div>`;
    if (!SX.form) return `<div class="empty">ต้องใช้ sixski-admin v1.39.0 ขึ้นไป อัปเดตแล้ว restart sixski-admin</div>`;
    return SX.form.tabs("data-sktab", TABS, tab, X.rec ? 'data-sk="rec"' : "") + BODY[tab](SX.form);
  }
  function click(e) {
    const t = e.target.closest("[data-sktab]"); if (t) { tab = t.dataset.sktab; tipOff(); SX.renderAll(); return true; }
    const el = e.target.closest("button[data-sk]"); if (!el || el.disabled) return false;
    const d = el.dataset, a = d.sk, on = !el.classList.contains("on");
    if (a === "sg") { sg = Number(d.k); tipOff(); SX.renderAll(); }
    else if (a === "tg") { tg = d.k; tipOff(); SX.renderAll(); }
    else if (a === "starter") act("starter", { key: d.k, on });
    else if (a === "zero") act("zeroPoints", { on });
    else if (a === "year") act("year", { kind: d.kind, key: d.k, y1: on });
    else if (a === "rec") { const r = X.rec[tab], at = tab; SX.recommend({ set: "ตั้งค่า", spell: "คาถา", talent: "Talent" }[tab], r.rows, r.same, (keys) => act("recommend", { tab: at, keys }), tab === "spell" ? "คาถาเริ่มต้นไม่ถูกแตะ" : ""); }
    return true;
  }
  const SEND = { num: "num", smana: "spellMana", tlv: "talentLv", tmana: "talentMana" };
  function change(e) {
    const d = e.target.dataset; if (!d || !SEND[d.sk]) return false;
    const v = e.target.value.trim(), blank = d.sk === "smana" || d.sk === "tmana";
    if (v === "" ? !blank : !/^\d+$/.test(v)) { e.target.classList.add("bad"); SX.toast("ใส่เป็นตัวเลข", false); return true; }
    act(SEND[d.sk], { key: d.k, value: v }); return true;
  }
  function keydown(e) { if (e.key !== "Enter" || !e.target.dataset || !SEND[e.target.dataset.sk]) return false; e.preventDefault(); e.target.blur(); return true; }
  // ---------- ชี้ที่สกิล = รูปใหญ่ + คำอธิบาย ----------
  let tip = null;
  function tipOff() { if (tip) tip.style.display = "none"; }
  function tipOn(r) {
    const [kind, key] = r.dataset.tip.split("|"), x = (kind === "spell" ? X.spells : X.talents).find((s) => s.key === key); if (!x) return tipOff();
    if (!tip) { tip = document.createElement("div"); tip.className = "sk-tip"; document.body.appendChild(tip); }
    const cost = kind === "spell" ? (x.canMana ? (x.mana == null ? X.manaCentral : x.mana) : null) : x.mana;
    const needs = kind === "talent" && x.needs ? (X.spells.find((s) => s.key === x.needs) || {}).en : "";
    tip.innerHTML = `${icon(kind, x)}<div><b>${esc(x.en)}</b><span>${esc(x.th)}</span><small>${[yr(x.y1), kind === "talent" ? `เลเวล ${x.lv}` : "", cost == null ? "" : `มานา ${cost}`, x.forbidden ? "ต้องห้าม" : "", needs ? `ต้องมี ${esc(needs)}` : ""].filter(Boolean).join(" · ")}</small></div>`;
    tip.style.display = "flex";
    const b = r.getBoundingClientRect(), t = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(b.left + 30, innerWidth - t.width - 8))}px`;
    tip.style.top = `${b.bottom + t.height + 10 > innerHeight ? b.top - t.height - 6 : b.bottom + 6}px`;
    return undefined;
  }
  if (document.addEventListener) {
    document.addEventListener("mouseover", (e) => { const r = X && SX.S.page === ID && e.target.closest ? e.target.closest("[data-tip]") : null; if (r) tipOn(r); else tipOff(); });
    document.addEventListener("scroll", tipOff, true);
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
  SX.registerPage(ID, { render, click, change, keydown, who, data(d) { X = d; return true; } });
})();
