// =====================================================================
// sixski-dungeon v1.0.0: หน้า ⚔️ ดันเจียน ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 🗺️ ดันเจียน (จุดเกิด / บอส / ดรอป / ทางเข้า) · 📈 เลเวล (ให้ EXP / ตั้งเลเวล) · ⚙️ ตั้งค่า (ตาราง EXP · พลัง · หลอด)
// =====================================================================
(() => {
  const ID = "dungeon";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "dun", open = "", lq = "", lqTimer = 0;
  const P = (k) => !!(X && X.perms && X.perms[k]);
  const dm = (d) => (d == null ? "คนละแผนที่" : `${d < 10 ? d.toFixed(1) : Math.round(d)} ม.`);
  const fmt = (n) => Number(n || 0).toLocaleString("en-US");
  const dunOf = (id) => X && X.list.find((d) => d.id === id);
  const itemName = (id) => { if (id === "__money") return `💰 เงิน (${X.currency})`; const it = (X.items || []).find((x) => x.id === id); return it ? `${it.icon} ${it.label}` : id; };
  const askNum = (title, cur, unit, lo, hi, fn) => SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });

  function tabs() {
    const T = [["dun", "🗺️ ดันเจียน", P("dunManage")], ["lv", "📈 เลเวล", P("dunLevels")], ["set", "⚙️ ตั้งค่า", P("dunSettings")]].filter((t) => t[2]);
    if (!T.some((t) => t[0] === tab)) tab = T.length ? T[0][0] : "dun";
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-dn="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  // ---------------- 🗺️ รายการดันเจียน ----------------
  function dunTab() {
    const warn = [!X.npcApi ? "เซิร์ฟไม่มีระบบมอน (NPC.create) ของ ArcaneMP · เสกมอนไม่ได้" : "", !X.bag ? "ไม่พบ Portkey_Bag · ของดรอปเข้ากระเป๋าไม่ได้ (EXP ยังได้)" : ""].filter(Boolean).map((w) => `<div class="dn-warn">⚠️ ${esc(w)}</div>`).join("");
    if (open) { const d = dunOf(open); if (d) return warn + dunDetail(d); open = ""; }
    const rows = X.list.map((d) => SX.row(`data-dn="open" data-id="${esc(d.id)}"`, `<span class="ic">${esc(d.icon || "⚔️")}</span>`,
      `${esc(d.name)} ${d.on === false ? `<span class="dn-bp off">ปิด</span>` : `<span class="dn-bp on">เปิด</span>`}${d.minLevel ? ` <span class="dn-bp">Lv ${d.minLevel}+</span>` : ""}`,
      `รัศมี ${d.radiusM} ม. · ${d.spawns.length} จุดเกิด · มอน ${d.st.alive}/${d.st.total}${d.boss ? ` · 👑 ${esc(d.boss.name || d.boss.enemy)} ${d.st.boss && d.st.boss.alive ? "(อยู่)" : ""}` : ""} · ทางเข้า ${(d.entrances || []).length} · ${dm(d.d)}`,
      `<span class="ch">›</span>`)).join("");
    return `${warn}<div class="dn-tip">ไปยืนกลางพื้นที่ที่จะเป็นดันเจียน แล้วกด ＋ · มอนเกิดเฉพาะตอนมีผู้เล่นใกล้ · มอนอยู่ทั้งเซิร์ฟตอนนี้ ${X.live} ตัว</div>
      <div class="dn-chips"><span class="dn-chip on" data-dn="add">＋ สร้างดันเจียนตรงที่ฉันยืน</span><span class="dn-chip" data-dn="try">🧪 ลองเสกมอน 1 ตัว</span></div>
      ${rows || `<div class="empty">ยังไม่มีดันเจียน</div>`}`;
  }
  function mobRow(d, s, boss) {
    const drops = (s.drops || []).length;
    return `<div class="rw dn-row${boss ? " boss" : ""}"><span class="ic">${boss ? "👑" : esc(s.icon)}</span>
      <div class="t"><div class="a">${boss ? `${esc(s.name || "บอส")} <span class="dn-bp gold">${esc(s.enemy)}</span>` : `${esc(s.enemy)} ×${s.count}`}</div>
        <div class="b">${boss ? `เกิดใหม่ ${s.respawnMin} นาที` : `เกิดใหม่ ${s.respawnSec} วิ · มีอยู่ ${s.alive}`} · ขนาด ×${s.scale} · ทน ×${s.hpMult} · แรง ×${s.dmgMult} · ${fmt(s.exp)} EXP · ดรอป ${drops} · ${dm(s.d)}</div></div>
      <button class="btn sm" data-dn="mob" data-s="${boss ? "boss" : esc(s.id)}">✎</button>
      <button class="btn sm" data-dn="drops" data-s="${boss ? "boss" : esc(s.id)}">🎁</button>
      <button class="btn sm" data-dn="goto" data-s="${boss ? "boss" : esc(s.id)}" ${s.d == null ? "disabled" : ""}>📍</button>
      <button class="btn sm d" data-dn="mobdel" data-s="${boss ? "boss" : esc(s.id)}">🗑</button></div>`;
  }
  function dunDetail(d) {
    const ents = (d.entrances || []).map((e, i) => `<div class="rw dn-row"><span class="ic">🚪</span><div class="t"><div class="a">ทางเข้า ${i + 1}</div><div class="b">${dm(e.d)} · กด F วาร์ปไปจุดเริ่ม</div></div>
      <button class="btn sm" data-dn="goto" data-e="${esc(e.id)}" ${e.d == null ? "disabled" : ""}>📍</button><button class="btn sm d" data-dn="entdel" data-e="${esc(e.id)}">🗑</button></div>`).join("");
    return `<div class="dn-head"><button class="btn sm" data-dn="back">‹ ทั้งหมด</button><b>${esc(d.icon || "⚔️")} ${esc(d.name)}</b>
        <button class="btn sm" data-dn="edit">✎ ตั้งค่า</button><button class="btn sm p" data-dn="test">🧪 เสกทั้งหมด</button><button class="btn sm" data-dn="clear">🧹 ล้างมอน</button><button class="btn sm d" data-dn="del">🗑</button></div>
      <div class="dn-tip">ไปยืนตรงจุด แล้วกดปุ่มด้านล่าง · จุดเกิดหนึ่งจุดเกิดมอนได้หลายตัวรอบ ๆ (รัศมี 2.5 ม.) · บอสเกิดได้ทุกเมื่อ ตายแล้วรอตามเวลาที่ตั้ง</div>
      <div class="dn-chips"><span class="dn-chip on" data-dn="spawnadd">＋ จุดเกิดมอนตรงนี้</span><span class="dn-chip on gold" data-dn="bossadd">👑 ${d.boss ? "ย้าย/เปลี่ยนบอสมาตรงนี้" : "ตั้งบอสตรงนี้"}</span><span class="dn-chip on red" data-dn="entadd">🚪 ป้ายทางเข้าตรงนี้</span></div>
      <div class="sec h">👾 จุดเกิดมอน (${d.spawns.length})</div>${d.spawns.map((s) => mobRow(d, s, false)).join("") || `<div class="empty">ยังไม่มีจุดเกิด</div>`}
      <div class="sec h">👑 บอส</div>${d.boss ? mobRow(d, d.boss, true) : `<div class="empty">ยังไม่มีบอส</div>`}
      <div class="sec h">🚪 ทางเข้า (${(d.entrances || []).length})</div>${ents || `<div class="empty">ยังไม่มีป้ายทางเข้า (เดินเข้าเขตเองได้เสมอ)</div>`}`;
  }
  // เลือกมอน (หมวด → ตัว)
  function pickEnemy(title, fn, g) {
    const groups = X.groups || [];
    if (g == null) return SX.pickList(title, groups.map(([n, l], i) => [String(i), n, `${l.length} ชนิด`]).concat([["custom", "✏️ ใส่รหัสเอง", "รหัส EnemyDefinition ของเกม"]]), "", (v) => {
      if (v === "custom") { SX.askText("รหัสมอน", "เช่น SpiderVenomous · Troll_Forest", "", (t) => { if (!t) return false; fn(t.trim()); }, { max: 120, ok: "ใช้รหัสนี้" }); return false; }
      pickEnemy(title, fn, Number(v)); return false;
    });
    const [n, l] = groups[g];
    SX.pickList(`${title} · ${n}`, l.map((e) => [e, e, ""]), "", (v) => fn(v));
  }
  function mobSheet(d, sid) {
    const boss = sid === "boss", s = boss ? d.boss : d.spawns.find((x) => x.id === sid); if (!s) return;
    const op = (v, a, b) => `<div class="op" data-pick="${v}"><div>${a}<small style="display:block;color:#8d8d94">${b}</small></div><span class="ch">›</span></div>`;
    SX.openSheet(`<h4>${boss ? "👑 ตั้งค่าบอส" : "👾 ตั้งค่าจุดเกิด"}</h4>
      ${boss ? op("name", "ชื่อบอส (ป้ายลอย)", esc(s.name || "บอส")) : ""}
      ${op("enemy", "ชนิดมอน", esc(s.enemy))}
      ${boss ? op("respawnMin", "เวลาเกิดใหม่หลังตาย", `${s.respawnMin} นาที`) : op("count", "จำนวน", `${s.count} ตัว`) + op("respawnSec", "เวลาเกิดใหม่ (ต่อตัว)", `${s.respawnSec} วินาที`)}
      ${op("exp", "EXP ที่ให้ (แบ่งตามดาเมจ)", `${fmt(s.exp)} EXP`)}
      ${op("scale", "ขนาด", `×${s.scale}`)}${op("hpMult", "ความทน (รับดาเมจน้อยลง)", `×${s.hpMult}`)}${op("dmgMult", "ความแรง (ตีผู้เล่นแรงขึ้น)", `×${s.dmgMult}`)}
      ${op("here", "📍 ย้ายมาตรงที่ฉันยืน", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      const set = (o) => act("spawnSet", { id: d.id, spawn: sid, set: o });
      if (v === "here") { act("spawnSet", { id: d.id, spawn: sid, here: true }); return; }
      if (v === "enemy") { pickEnemy("ชนิดมอน", (e) => set({ enemy: e })); return false; }
      if (v === "name") { SX.askText("ชื่อบอส", "ขึ้นบนป้ายลอยเหนือบอส (ภาษาไทยได้)", s.name || "", (t) => { if (!t) return false; set({ name: t }); }, { value: s.name || "", max: 30, ok: "บันทึก" }); return false; }
      const R = { count: [1, 20, "ตัว"], respawnSec: [5, 86400, "วินาที"], respawnMin: [0.1, 10080, "นาที"], exp: [0, 1000000, "EXP"], scale: [0.2, 5, "เท่า"], hpMult: [0.1, 50, "เท่า"], dmgMult: [0.1, 50, "เท่า"] }[v];
      if (R) { askNum(v, s[v], R[2], R[0], R[1], (n) => set({ [v]: n })); return false; }
      return false;
    });
  }
  function dropsSheet(d, sid) {
    const boss = sid === "boss", s = boss ? d.boss : d.spawns.find((x) => x.id === sid); if (!s) return;
    const drops = (s.drops || []).map((x) => ({ ...x }));
    const save = () => act("dropSet", { id: d.id, spawn: sid, drops });
    SX.openSheet(`<h4>🎁 ของดรอป · ${esc(boss ? s.name || "บอส" : s.enemy)}</h4><p>ทอยทีละรายการ · ได้แล้วสุ่มว่าใครได้ตามดาเมจ · เข้ากระเป๋า F5</p>
      ${drops.map((x, i) => `<div class="op" data-pick="e:${i}"><div>${esc(itemName(x.item))}<small style="display:block;color:#8d8d94">×${x.min === x.max ? x.min : `${x.min}–${x.max}`} · โอกาส ${x.chance}%</small></div><span class="ch">✎</span></div>`).join("") || `<div class="empty">ยังไม่มีของดรอป</div>`}
      ${drops.length < 20 ? `<div class="op" data-pick="add"><div>＋ เพิ่มของดรอป</div></div>` : ""}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "add") {
        const list = [["__money", `💰 เงิน (${X.currency})`, "ใส่จำนวนเงินเป็นช่วง"]].concat((X.items || []).map((it) => [it.id, `${it.icon} ${it.label}`, it.id]));
        SX.pickList("เลือกของดรอป (ไอเท็มในกระเป๋า F5)", list, "", (id) => { drops.push({ item: id, min: id === "__money" ? 10 : 1, max: id === "__money" ? 50 : 1, chance: 50 }); save(); setTimeout(() => dropsSheet(dunOf(d.id) || d, sid), 400); });
        return false;
      }
      if (v.startsWith("e:")) {
        const i = Number(v.slice(2)), x = drops[i];
        SX.pickList(esc(itemName(x.item)), [["min", "จำนวนต่ำสุด", String(x.min)], ["max", "จำนวนสูงสุด", String(x.max)], ["chance", "โอกาสดรอป", `${x.chance}%`], ["del", "🗑 ลบรายการนี้", ""]], "", (k) => {
          if (k === "del") { drops.splice(i, 1); save(); setTimeout(() => dropsSheet(dunOf(d.id) || d, sid), 400); return; }
          askNum(k === "chance" ? "โอกาสดรอป (%)" : k === "min" ? "จำนวนต่ำสุด" : "จำนวนสูงสุด", x[k], k === "chance" ? "%" : "ชิ้น", k === "chance" ? 0 : 1, k === "chance" ? 100 : 9999, (n) => { x[k] = n; if (x.max < x.min) x.max = x.min; save(); setTimeout(() => dropsSheet(dunOf(d.id) || d, sid), 400); });
          return false;
        });
        return false;
      }
      return false;
    });
  }
  function editSheet(d) {
    const op = (v, a, b) => `<div class="op" data-pick="${v}"><div>${a}<small style="display:block;color:#8d8d94">${b}</small></div><span class="ch">›</span></div>`;
    SX.openSheet(`<h4>⚔️ ตั้งค่าดันเจียน</h4>
      ${op("name", "ชื่อ", esc(d.name))}${op("icon", "ไอคอน", esc(d.icon || "⚔️"))}
      ${op("radiusM", "รัศมีเขตดันเจียน", `${d.radiusM} ม.`)}${op("minLevel", "เลเวลขั้นต่ำ", d.minLevel ? `Lv ${d.minLevel}+ (ต่ำกว่านี้: ไม่ได้ EXP/ของดรอป · กด F เข้าไม่ได้)` : "ไม่จำกัด")}
      <div class="op" data-pick="on"><div>เปิดใช้งาน<small style="display:block;color:#8d8d94">ปิด = ล้างมอน + ซ่อนป้ายทางเข้า</small></div>${SX.sw(d.on !== false, "")}</div>
      ${op("center", "📍 ย้ายจุดกลางเขตมาตรงที่ฉันยืน", "")}${op("start", "🚩 จุดเริ่ม (ที่ทางเข้าวาร์ปมา) = ตรงที่ฉันยืน", "")}
      <div class="ba"><button class="btn p" data-cancel>เสร็จ</button></div>`, (v) => {
      if (v == null) return false;
      if (v === "name") { SX.askText("ชื่อดันเจียน", "", d.name, (t) => { if (!t) return false; act("dunSet", { id: d.id, name: t }); }, { value: d.name, max: 30, ok: "บันทึก" }); return false; }
      if (v === "icon") { SX.pickList("ไอคอน", ["⚔️", "🕷️", "👹", "🧟", "🐺", "👺", "🧙", "🗿", "🐉", "🏰", "🕳️", "💀"].map((i) => [i, i, ""]), d.icon || "⚔️", (i) => act("dunSet", { id: d.id, icon: i })); return false; }
      if (v === "radiusM") { askNum("รัศมีเขตดันเจียน", d.radiusM, "เมตร", 5, 1000, (n) => act("dunSet", { id: d.id, radiusM: n })); return false; }
      if (v === "minLevel") { askNum("เลเวลขั้นต่ำ (0 = ไม่จำกัด)", d.minLevel || 0, "", 0, 999, (n) => act("dunSet", { id: d.id, minLevel: n })); return false; }
      if (v === "on") { act("dunSet", { id: d.id, on: d.on === false }); return; }
      if (v === "center") { act("dunSet", { id: d.id, center: true }); return; }
      if (v === "start") { act("dunSet", { id: d.id, start: true }); return; }
      return false;
    });
  }
  // ---------------- 📈 เลเวล ----------------
  function lvTab() {
    const rows = X.levels.map((r) => `<div class="rw dn-row"><span class="ic">${r.on ? "🟢" : "⚪"}</span>
      <div class="t"><div class="a">${esc(r.name)} <span class="dn-bp lv">Lv ${r.lv}</span></div><div class="b">${r.lv >= X.maxLv ? "MAX" : `${fmt(r.exp)} / ${fmt(r.need)} EXP`}</div></div>
      <button class="btn sm p" data-dn="expadd" data-acc="${esc(r.acc)}" data-n="${esc(r.name)}">± EXP</button><button class="btn sm" data-dn="lvset" data-acc="${esc(r.acc)}" data-n="${esc(r.name)}">ตั้งเลเวล</button><button class="btn sm d" data-dn="lvreset" data-acc="${esc(r.acc)}" data-n="${esc(r.name)}">รีเซ็ต</button></div>`).join("");
    return `<div class="dn-tip">ออนไลน์ขึ้นก่อน · เลเวลสูงสุด Lv ${X.maxLv} · ตาราง EXP ตั้งที่แท็บ ⚙️</div>
      <input class="in" id="dn-lq" placeholder="ค้นหาชื่อผู้เล่น" value="${esc(lq)}" style="margin:6px 4px;width:calc(100% - 8px)">
      ${rows || `<div class="empty">ยังไม่มีข้อมูล</div>`}`;
  }
  // ---------------- ⚙️ ตั้งค่า ----------------
  function setTab() {
    const s = X.settings, r = (k, i, a, b, v) => SX.row(`data-dn="set" data-v="${k}"`, `<span class="ic">${i}</span>`, a, b, `<span class="v">${v}</span><span class="ch">›</span>`);
    const sw = (k, i, a, b, on) => SX.row("", `<span class="ic">${i}</span>`, a, b, SX.sw(on, `data-dn="sw" data-v="${k}"`), false);
    const t = s.expTable || [];
    const table = t.map((n, i) => `<tr><td>Lv ${i + 1}</td><td><input class="in dn-exp" type="number" min="1" value="${n}" data-lv="${i + 1}"></td><td class="mu">รวม ${fmt(t.slice(0, i + 1).reduce((a, b) => a + b, 0))}</td></tr>`).join("");
    return `<div class="sec h">📈 ตาราง EXP (EXP เต็มหลอดของแต่ละเลเวล)</div>
      ${r("maxLevel", "🔝", "เลเวลสูงสุด", "เลเวลสุดท้ายหลอดเต็มค้าง (MAX)", `Lv ${s.maxLevel}`)}
      ${r("fill", "🪄", "เติมตารางอัตโนมัติ", "เริ่มที่ … เพิ่มทีละ … (แล้วแก้ทีละเลเวลต่อได้)", "")}
      ${r("expMult", "✖️", "ตัวคูณ EXP ทั้งเซิร์ฟ", "เช่น ×2 ช่วงอีเวนต์", `×${s.expMult}`)}
      <div class="dn-tw"><table class="dn-t"><tr><th>เลเวล</th><th>EXP เต็มหลอด (แก้แล้วกดออกจากช่อง = บันทึก)</th><th>EXP สะสม</th></tr>${table}</table></div>
      <div class="sec h">💪 พลังจากเลเวล</div>
      ${sw("hpOn", "❤️", "เลเวลเพิ่มเลือดสูงสุด", "ถ้าชนกับระบบอื่นที่ตั้งเลือด ให้ปิด", s.hpOn !== false)}
      ${r("hpPerLevel", "❤️", "เลือดต่อเลเวล", "ฐาน = เลือดเดิมของตัวละคร", `+${s.hpPerLevel}`)}
      ${sw("dmgOn", "⚔️", "เลเวลเพิ่มดาเมจ", "ใช้กับ PvP ด้วย ถ้าเซิร์ฟใช้ระบบ PvP ของ ArcaneMP", s.dmgOn !== false)}
      ${r("dmgPerLevelPct", "⚔️", "ดาเมจต่อเลเวล", "", `+${s.dmgPerLevelPct}%`)}${r("dmgCapPct", "🧱", "ดาเมจเพิ่มสูงสุด", "", `+${s.dmgCapPct}%`)}
      <div class="sec h">▬ หลอด EXP บนจอ</div>
      ${sw("barOn", "▬", "แสดงหลอด EXP", "กลางล่างจอ", s.bar.on !== false)}
      ${r("barWidth", "↔️", "ความกว้าง", "% ของจอ", `${s.bar.widthPct}%`)}${r("barBottom", "↕️", "ห่างขอบล่าง", "พิกเซล", `${s.bar.bottomPx} px`)}
      ${sw("barText", "🔢", "แสดงตัวเลข (Lv · EXP)", "", s.bar.text !== false)}
      <div class="sec h">⚔️ ดันเจียน</div>
      ${r("maxMobs", "👾", "มอนสูงสุดทั้งเซิร์ฟ", "กันเซิร์ฟหน่วง", `${s.maxMobs} ตัว`)}
      ${r("spawnRangeM", "📡", "ระยะเริ่มเสกมอน", "ผู้เล่นห่างขอบดันเจียนไม่เกินนี้", `${s.spawnRangeM} ม.`)}
      ${r("idleDespawnSec", "💤", "ไม่มีคนนานเท่านี้ = เก็บมอน", "", `${s.idleDespawnSec} วิ`)}
      ${r("minSharePct", "🎯", "ดาเมจขั้นต่ำที่ได้รางวัล", "% ของดาเมจทั้งหมดที่มอนโดน", `${s.minSharePct}%`)}
      ${r("enterRangeM", "🚪", "ระยะกด F ที่ป้ายทางเข้า", "", `${s.enterRangeM} ม.`)}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "ดันเจียน" · ระยะมองเห็นป้ายตั้งที่ 🪑 พร็อพ › ⚙️ ตั้งค่า</div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="dg">${tabs()}${tab === "lv" ? lvTab() : tab === "set" ? setTab() : dunTab()}</div>`;
  }
  // ---------------- คลิก ----------------
  function click(e) {
    const el = e.target.closest("[data-dn]");
    if (!el || el.disabled) return !!e.target.closest(".dg");
    const d0 = el.dataset, a = d0.dn, d = dunOf(open);
    if (a === "tab") { tab = d0.v; SX.renderAll(); return true; }
    if (a === "open") { open = d0.id; SX.renderAll(); return true; }
    if (a === "back") { open = ""; SX.renderAll(); return true; }
    if (a === "add") { SX.askText("สร้างดันเจียน", "ชื่อดันเจียน (สร้างตรงที่คุณยืน)", "เช่น ถ้ำแมงมุม", (t) => { if (!t) return false; act("dunAdd", { name: t }); }, { max: 30, ok: "สร้าง" }); return true; }
    if (a === "try") { pickEnemy("ลองเสกมอน (ตรงหน้า 6 ม. · หายใน 60 วิ)", (en) => act("mobTry", { enemy: en })); return true; }
    if (!d && ["edit", "test", "clear", "del", "spawnadd", "bossadd", "entadd", "mob", "drops", "goto", "mobdel", "entdel"].includes(a)) return true;
    if (a === "edit") { editSheet(d); return true; }
    if (a === "test") { act("dunTest", { id: d.id }); return true; }
    if (a === "clear") { act("dunClear", { id: d.id }); return true; }
    if (a === "del") { SX.askText("ลบดันเจียน", `ลบ "${d.name}" ทั้งจุดเกิด บอส และทางเข้า? (ย้อนกลับไม่ได้)`, null, () => { act("dunDel", { id: d.id }); open = ""; }, { ok: "ลบ", danger: true }); return true; }
    if (a === "spawnadd") { pickEnemy("มอนของจุดเกิดนี้", (en) => act("spawnAdd", { id: d.id, enemy: en })); return true; }
    if (a === "bossadd") { pickEnemy("ชนิดบอส", (en) => { setTimeout(() => SX.askText("ชื่อบอส", "ขึ้นบนป้ายลอยเหนือบอส", "เช่น ราชินีแมงมุม", (t) => { act("bossSet", { id: d.id, enemy: en, name: t || "บอส" }); }, { max: 30, ok: "ตั้งบอส" }), 50); }); return true; }
    if (a === "entadd") { act("entAdd", { id: d.id }); return true; }
    if (a === "mob") { mobSheet(d, d0.s); return true; }
    if (a === "drops") { dropsSheet(d, d0.s); return true; }
    if (a === "goto") { act("dunGoto", d0.e ? { id: d.id, ent: d0.e } : d0.s === "boss" ? { id: d.id, boss: true } : { id: d.id, spawn: d0.s }); return true; }
    if (a === "mobdel") { SX.askText("ลบ", d0.s === "boss" ? "ลบบอสของดันเจียนนี้?" : "ลบจุดเกิดนี้?", null, () => act("spawnDel", { id: d.id, spawn: d0.s }), { ok: "ลบ", danger: true }); return true; }
    if (a === "entdel") { act("entDel", { id: d.id, ent: d0.e }); return true; }
    // 📈 เลเวล
    if (a === "expadd") { SX.askText(`± EXP · ${d0.n}`, "ใส่ตัวเลข (ติดลบ = หัก) เช่น 500 หรือ -200", "", (t) => { const n = Number(t); if (!Number.isFinite(n) || !n) { SX.toast("ใส่ตัวเลข", false); return false; } act("expAdd", { acc: d0.acc, n }); }, { max: 12, ok: "ยืนยัน" }); return true; }
    if (a === "lvset") { askNum(`ตั้งเลเวล · ${d0.n}`, 1, "", 1, X.maxLv, (n) => act("lvSet", { acc: d0.acc, lv: n })); return true; }
    if (a === "lvreset") { SX.askText("รีเซ็ตเลเวล", `ให้ ${d0.n} กลับเป็น Lv 1 · 0 EXP?`, null, () => act("lvSet", { acc: d0.acc, lv: 1 }), { ok: "รีเซ็ต", danger: true }); return true; }
    // ⚙️
    if (a === "sw") {
      const s = X.settings, k = d0.v;
      if (k === "barOn") act("settings", { bar: { on: s.bar.on === false } });
      else if (k === "barText") act("settings", { bar: { text: s.bar.text === false } });
      else act("settings", { [k]: s[k] === false });
      return true;
    }
    if (a === "set") {
      const s = X.settings, k = d0.v;
      const map = { maxLevel: ["เลเวลสูงสุด", 2, 999, ""], expMult: ["ตัวคูณ EXP", 0, 100, "เท่า"], hpPerLevel: ["เลือดต่อเลเวล", 0, 1000, ""], dmgPerLevelPct: ["ดาเมจต่อเลเวล", 0, 100, "%"], dmgCapPct: ["ดาเมจเพิ่มสูงสุด", 0, 1000, "%"], maxMobs: ["มอนสูงสุดทั้งเซิร์ฟ", 1, 1000, "ตัว"], spawnRangeM: ["ระยะเริ่มเสกมอน", 0, 500, "เมตร"], idleDespawnSec: ["ไม่มีคนนานเท่านี้ = เก็บมอน", 10, 86400, "วินาที"], minSharePct: ["ดาเมจขั้นต่ำที่ได้รางวัล", 0, 100, "%"], enterRangeM: ["ระยะกด F ที่ป้ายทางเข้า", 1, 20, "เมตร"] };
      if (map[k]) { const [t, lo, hi, u] = map[k]; askNum(t, s[k], u, lo, hi, (n) => act("settings", { [k]: n })); return true; }
      if (k === "barWidth") { askNum("ความกว้างหลอด EXP", s.bar.widthPct, "% ของจอ", 10, 100, (n) => act("settings", { bar: { widthPct: n } })); return true; }
      if (k === "barBottom") { askNum("ห่างขอบล่าง", s.bar.bottomPx, "พิกเซล", 0, 600, (n) => act("settings", { bar: { bottomPx: n } })); return true; }
      if (k === "fill") {
        SX.askText("เติมตารางอัตโนมัติ", "ใส่ 2 ตัวเลขคั่นด้วย , : เริ่มที่ , เพิ่มทีละ  เช่น 500, 100 = Lv1 500 · Lv2 600 · Lv3 700 …", "500, 100", (t) => {
          const [a1, b1] = String(t).split(/[,\s]+/).map(Number);
          if (!Number.isFinite(a1) || a1 < 1 || !Number.isFinite(b1) || b1 < 0) { SX.toast("ใส่แบบ 500, 100", false); return false; }
          act("settings", { expFill: { start: a1, step: b1 } });
        }, { value: "500, 100", ok: "เติมตาราง" });
        return true;
      }
    }
    return true;
  }
  function change(e) {
    const t = e.target;
    if (t.classList && t.classList.contains("dn-exp")) { const n = Math.round(Number(t.value)); if (!Number.isFinite(n) || n < 1) { SX.toast("ต้องเป็นตัวเลข 1 ขึ้นไป", false); return true; } act("settings", { expRow: { lv: Number(t.dataset.lv), need: n } }); return true; }
    return false;
  }
  function input(e) {
    if (e.target.id === "dn-lq") { lq = e.target.value; clearTimeout(lqTimer); lqTimer = setTimeout(() => SX.get(ID), 300); return true; }
    return !!(e.target.classList && e.target.classList.contains("dn-exp"));
  }
  SX.registerPage(ID, {
    render, click, change, input,
    opts: () => ({ q: lq }),
    data(d) {
      const typing = document.activeElement && (document.activeElement.classList.contains("dn-exp") || document.activeElement.id === "dn-lq");
      X = d; return !typing;
    },
  });
})();
