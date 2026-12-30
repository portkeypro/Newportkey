// =====================================================================
// Portkey_Potion v1.5.0: หน้า 🧪 ปรุงยา ในเมนู ADMIN (sixski-admin v1.9.1+)
// แท็บ: 🧪 โต๊ะ (วาง/ชื่อ/ย้าย/วาร์ป/ลบ/แบบโต๊ะ) · 🍯 โต๊ะ+หม้อ (v1.3.0 เลือกแบบโต๊ะ/หม้อหลายแบบ ค้นโมเดลเอง · ชั้นวาง ท่อ + ขยับ) · 🧍 ท่าทาง (5 จังหวะ ค้นจากไฟล์เกม ลองบนตัวเอง) · 🫧 เอฟเฟค (v1.2.0 น้ำเดือดในหม้อ / ตอนใส่วัตถุดิบ)
// =====================================================================
(() => {
  const ID = "potion";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "table", sel = "", part = "cauldron", slot = "", rsel = "", icat = "", lastPick = "", fsel = "", fmore = "", psel = "", rnew = false;
  const dm = (d) => (d == null ? "คนละแผนที่" : `${d < 10 ? d.toFixed(1) : Math.round(d)} ม.`);
  const lbl = (list, k) => { const t = (list || []).find(([x]) => x === k); return t ? t[1] : k; };
  const askNum = (title, cur, unit, lo, hi, fn) => SX.askText(title, `ตัวเลข ${lo}–${hi} ${unit}`, String(cur), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) { SX.toast(`ต้องเป็นตัวเลข ${lo}–${hi}`, false); return false; } fn(n); }, { value: String(cur), ok: "บันทึก" });
  const ok = (v) => v === "ok";
  const mName = (s) => (s.model === "custom" ? `🔍 ${s.modelName}` : lbl(X.models, s.model));
  const cName = (s) => (s.cauldron === "custom" ? `🔍 ${s.cauldronName}` : lbl(X.cauldrons, s.cauldron));
  // ชิปแบ่งกลุ่ม [k, label, group] · ข้าม custom (เลือกผ่านการค้น)
  const groupChips = (list, cur, pp) => {
    const groups = [];
    for (const [k, l, g] of list || []) { if (k === "custom") continue; let G = groups.find((x) => x[0] === (g || "")); if (!G) groups.push((G = [g || "", []])); G[1].push([k, l]); }
    return groups.map(([g, items]) => `${g ? `<div class="pp-tip"><b>${esc(g)}</b></div>` : ""}<div class="pp-chips">${items.map(([k, l]) => `<span class="pp-chip ${cur === k ? "on" : ""}" data-pp="${pp}" data-v="${esc(k)}">${esc(l)}</span>`).join("")}</div>`).join("");
  };
  const stOf = () => (X.stations || []).find((s) => s.id === sel) || (X.stations || [])[0] || null;

  function tabs() {
    const T = [["table", "🧪 โต๊ะ"], ["pot", "🍯 โต๊ะ+หม้อ"], ["fx", "🫧 เอฟเฟค"], ["anim", "🧍 ท่าทาง"], ["recipe", "📜 สูตร"], ["forage", "🌿 เก็บของ"]];
    return `<div class="tabs">${T.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pp="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  }
  function warns() {
    return [!X.bag ? "ไม่พบ Portkey_Bag · ปรุงยาไม่ได้" : "", !X.objApi ? "เซิร์ฟไม่มีคำสั่งวางของ (WorldObject) · โต๊ะไม่ขึ้นในเกม" : ""]
      .filter(Boolean).map((w) => `<div class="pp-warn">⚠️ ${esc(w)}</div>`).join("");
  }
  // ---------------- 🧪 โต๊ะ ----------------
  function tableTab() {
    const rows = (X.stations || []).map((s) => {
      const st = s.status || {};
      return `<div class="rw pp-row"><span class="ic">🧪</span><div class="t"><div class="a">${esc(s.name)}</div><div class="b">${esc(mName(s))}${!s.game ? ` · ${esc(cName(s))}` : ""} · ${dm(s.d)} · ${ok(st.table) ? "✅ ขึ้นแล้ว" : `⚠️ ${esc(st.table || "ยังไม่ขึ้น")}`}</div></div>
        <button class="btn sm" data-pp="pot" data-id="${esc(s.id)}" title="หม้อ / ขยับ">🍯</button><button class="btn sm" data-pp="pot" data-id="${esc(s.id)}" title="แบบโต๊ะ">🪵</button><button class="btn sm" data-pp="name" data-id="${esc(s.id)}" title="ชื่อ">✎</button><button class="btn sm" data-pp="move" data-id="${esc(s.id)}" title="ย้ายมาตรงที่ฉันยืน">📌</button><button class="btn sm" data-pp="go" data-id="${esc(s.id)}" title="วาร์ป">📍</button><button class="btn sm d" data-pp="del" data-id="${esc(s.id)}">🗑</button></div>`;
    }).join("");
    return `${warns()}<div class="pp-tip">ไปยืนตรงที่จะวาง <b>หันหน้าไปทางที่อยากให้โต๊ะอยู่</b> แล้วกด ＋ · โต๊ะขึ้นตรงหน้า 1.2 ม. · ผู้เล่นเดินใกล้แล้วกด <b>${esc(X.key)}</b> เปิดหน้าปรุงยา<br>🍯 / 🪵 เลือกแบบโต๊ะและหม้อ · <b>โต๊ะของเกม</b> หน้าปรุงยาของเกมจะเด้งขึ้นมาด้วย (ใช้วัตถุดิบในกระเป๋าเกม ไม่ใช่ F5)</div>
      <div class="pp-chips"><span class="pp-chip on" data-pp="add">＋ วางโต๊ะปรุงยาตรงหน้าฉัน</span></div>
      ${rows || `<div class="empty">ยังไม่มีโต๊ะปรุงยา</div>`}
      <div class="sec h">⚙️ ตั้งค่า</div>
      ${SX.row(`data-pp="radius"`, `<span class="ic">📏</span>`, `ระยะกด ${esc(X.key)} ที่โต๊ะ`, `${X.radiusM} ม.`, `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="maxb"`, `<span class="ic">🍯</span>`, "ปรุงพร้อมกันได้กี่หม้อ (ต่อตัวละคร)", `${X.maxBrews} หม้อ`, `<span class="ch">›</span>`)}`;
  }
  // v1.9.0 ขยับ/หมุนทั้งโต๊ะ (หม้อและของบนโต๊ะตามไปด้วย)
  function placeRows(s) {
    const P = s.pose || {};
    const mv = (k, l) => `<div class="pp-nudge"><span>${l}</span>${[-20, -5, -1, -0.1, 0.1, 1, 5, 20].map((v) => `<button class="btn sm" data-pp="tmove" data-k="${k}" data-v="${v}">${v > 0 ? "+" : ""}${v}</button>`).join("")}<button class="btn sm" data-pp="tmoveask" data-k="${k}" data-l="${esc(l)}" title="พิมพ์ค่าเอง">✎</button></div>`;
    return `<div class="sec h">🪵 ตำแหน่ง${s.noTable ? "หม้อ" : "โต๊ะ"} · x ${P.x} · y ${P.y} · z ${P.z} · หัน ${P.yaw}°</div>
      ${mv("fwd", "หน้า/หลัง")}${mv("side", "ซ้าย/ขวา")}${mv("z", "สูง/ต่ำ")}
      <div class="pp-nudge"><span>หมุน</span>${[-90, -15, -5, -1, -0.1, 0.1, 1, 5, 15, 90].map((v) => `<button class="btn sm" data-pp="tturn" data-v="${v}">${v > 0 ? "+" : ""}${v}°</button>`).join("")}<button class="btn sm" data-pp="tturnask" title="พิมพ์ค่าเอง">✎</button></div>
      <div class="pp-chips"><span class="pp-chip" data-pp="tface">🧭 หันหน้าเข้าหาฉัน</span><span class="pp-chip" data-pp="move" data-id="${esc(s.id)}">📌 ย้ายมาตรงที่ฉันยืน</span></div>
      <div class="pp-tip">หน่วยเป็นซม. · หน้า = ฝั่งที่คนยืนปรุง · หม้อ ชั้นวาง ท่อ น้ำเดือด และป้ายกำลังปรุง ขยับตามไปด้วย · คำสั่งแชท: /potionmove หน้า 10 · /potionrotate 15 · /potionrotate me</div>`;
  }
  // ---------------- 🍯 หม้อ ----------------
  function potTab() {
    const s = stOf();
    if (!s) return `<div class="empty">ยังไม่มีโต๊ะปรุงยา · ไปแท็บ 🧪 โต๊ะ แล้วกด ＋</div>`;
    sel = s.id;
    // v1.10.0 part "pot2".."pot4" = หม้อใบที่เพิ่ม
    const pots = s.pots || [], potN = /^pot[2-4]$/.test(part) ? Number(part[3]) : 0;
    if (potN && !pots.some((x) => x.n === potN)) part = "cauldron";
    const curPot = /^pot[2-4]$/.test(part) ? pots.find((x) => x.n === Number(part[3])) : null;
    const st = s.status || {}, o = curPot || s.parts[part] || {};
    const partList = [...X.parts.map(([k, l]) => [k, k === "cauldron" && pots.length ? "หม้อ 1" : l]), ...pots.map((x) => [`pot${x.n}`, `หม้อ ${x.n}`])];
    const pName = (x) => (x.cauldron === "custom" ? `🔍 ${x.name}` : lbl(X.cauldrons, x.cauldron));
    const pick = (X.stations || []).length > 1 ? `<div class="pp-chips">${X.stations.map((x) => `<span class="pp-chip ${x.id === s.id ? "on" : ""}" data-pp="sel" data-id="${esc(x.id)}">${esc(x.name)} · ${dm(x.d)}</span>`).join("")}</div>` : "";
    const nudge = (k, vals, l, unit) => `<div class="pp-nudge"><span>${l} (${o[k]}${unit})</span>${vals.map((v) => `<button class="btn sm" data-pp="nudge" data-k="${k}" data-v="${v}">${v > 0 ? "+" : ""}${v}${unit}</button>`).join("")}<button class="btn sm" data-pp="nudgeask" data-k="${k}" data-l="${esc(l)}" title="พิมพ์ค่าเอง">✎</button></div>`;
    const M = X.msearch || { q: "", list: [], total: 0 };
    const head = `${pick}<div class="pp-head"><b>🧪 ${esc(s.name)}</b><button class="btn sm" data-pp="go" data-id="${esc(s.id)}">📍 วาร์ปไปดู</button></div>
      <div class="sec h">🪵 แบบโต๊ะ · ตอนนี้: ${esc(mName(s))}${st.table && !ok(st.table) ? ` · ⚠️ ${esc(st.table)}` : ""}</div>
      ${groupChips(X.models, s.model, "mdl")}
      ${s.noTable ? `<div class="pp-tip">ไม่มีโต๊ะ: หม้อวางบนพื้น · ถ้าหม้อจมหรือลอย ใช้ ↔️ ขยับ › หม้อ › สูง/ต่ำ</div>` : ""}
      ${placeRows(s)}`;
    const find = `<div class="sec h">🔍 ค้นโมเดลอื่นจากไฟล์เกม${M.total ? ` (${M.total} ตัว)` : ""}</div>
      <div class="pp-chips"><span class="pp-chip on" data-pp="msearch">🔍 ${M.q ? `ค้น "${esc(M.q)}" ใหม่` : "พิมพ์คำค้น"}</span>${["cauldron", "filled", "brewing", "potion", "table", "desk"].map((q) => `<span class="pp-chip ${M.q === q ? "on" : ""}" data-pp="mq" data-v="${q}">${q}</span>`).join("")}</div>
      ${M.q ? (M.list.length ? M.list.map(([pth, n]) => `<div class="rw pp-row"><span class="ic">${/_C$/.test(pth) ? "🧩" : "📦"}</span><div class="t"><div class="a">${esc(n)}</div><div class="b pp-path">${esc(pth)}</div></div>
        <button class="btn sm pp-use" data-pp="muse" data-k="modelPath" data-p="${esc(pth)}">ใช้เป็นโต๊ะ</button>${!s.game ? `<button class="btn sm pp-use" data-pp="muse" data-k="cauldronPath" data-p="${esc(pth)}">ใช้เป็นหม้อ</button>` : ""}</div>`).join("") : `<div class="empty">ไม่เจอโมเดลชื่อนี้</div>`) : ""}
      <div class="pp-tip">ค้นจากรายชื่อพร็อพ (Portkey_Props) · 📦 = โมเดลเปล่า SM_ · 🧩 = blueprint BP_ ของเกม (มีระบบ/เอฟเฟคในตัว บางตัวอาจมีหน้าของเกมเด้ง) · กดแล้วเปลี่ยนในเกมทันที ถ้าไม่ขึ้นแปลว่าวางนอกด่านของมันไม่ได้</div>`;
    if (s.game) return `${head}<div class="pp-tip">"${esc(s.name)}" เป็นโต๊ะของเกม มีหม้อในตัวแล้ว · ถ้าจะเลือกหม้อเอง เลือกโต๊ะแบบอื่นก่อน</div>${find}`;
    return `${head}
      <div class="sec h">🍯 หม้อบนโต๊ะ (${(s.cauldron !== "none" ? 1 : 0) + pots.length}/${s.potsMax || 4})</div>
      ${SX.row(`data-pp="part" data-v="cauldron"`, `<span class="ic">${part === "cauldron" ? "👉" : "🍯"}</span>`, "หม้อ 1", cName(s), `<span class="ch">›</span>`)}
      ${pots.map((x) => `<div class="rw pp-row"><span class="ic">${curPot && curPot.n === x.n ? "👉" : "🍯"}</span><div class="t" data-pp="part" data-v="pot${x.n}"><div class="a">หม้อ ${x.n}</div><div class="b">${esc(pName(x))}${st[`pot${x.n}`] && !ok(st[`pot${x.n}`]) ? ` · ⚠️ ${esc(st[`pot${x.n}`])}` : ""}</div></div>
        <button class="btn sm" data-pp="part" data-v="pot${x.n}" title="เลือก / ขยับ">↔️</button><button class="btn sm d" data-pp="pdel" data-v="${x.n}" title="ลบหม้อใบนี้">🗑</button></div>`).join("")}
      ${pots.length < (s.potsMax || 4) - 1 ? `<div class="pp-chips"><span class="pp-chip on" data-pp="padd">＋ เพิ่มหม้อ</span></div>` : ""}
      <div class="pp-tip">กดหม้อใบไหน = เลือกแบบหม้อ/ขยับใบนั้น · หม้อที่เพิ่มขึ้นวางข้างใบแรก แล้วขยับไปวางบนเตาช่องอื่นด้วย ↔️ ขยับ · ปรุงยาแล้วได้ใบที่ว่าง</div>
      <div class="sec h">🍯 แบบหม้อ · ${curPot ? `หม้อ ${curPot.n}` : pots.length ? "หม้อ 1" : "หม้อ"} · ตอนนี้: ${esc(curPot ? pName(curPot) : cName(s))}</div>
      ${groupChips(curPot ? X.cauldrons.filter(([k]) => k !== "none") : X.cauldrons, curPot ? curPot.cauldron : s.cauldron, "caul")}
      ${SX.row("", `<span class="ic">🫧</span>`, "น้ำเดือดที่เราใส่เอง (แท็บ 🫧 เอฟเฟค)", s.boil === "auto" ? `อัตโนมัติ · ${s.boilOn ? "เปิด" : s.bpCauldron ? "ปิด (หม้อของเกมมีน้ำยาในตัว)" : "ปิด"}` : s.boil === "on" ? "เปิดเสมอ" : "ปิดเสมอ", SX.sw(!!s.boilOn, `data-pp="boil" data-v="${s.boilOn ? "off" : "on"}"`), false)}
      ${s.boil !== "auto" ? `<div class="pp-chips"><span class="pp-chip" data-pp="boil" data-v="auto">↩ อัตโนมัติ</span></div>` : ""}
      <div class="pp-tip">หม้อกลุ่ม <b>ของเกม (มีน้ำยาในตัว)</b> ใช้น้ำยา/น้ำเดือดของเกมเอง (ยังไม่แน่ใจว่าทุกตัวเดือดขยับ) · จุดปรุงยาห้องต้องประสงค์อาจมีหน้าของเกมเด้งตอนกด F</div>
      <div class="pp-tip">โต๊ะแต่ละแบบสูงไม่เท่ากัน ถ้าหม้อลอยหรือจม ใช้ ↔️ ขยับ ด้านล่าง · โต๊ะห้องต้องประสงค์บางแบบอาจมีหม้อในตัวแล้ว เลือก "ไม่มีหม้อ" ได้</div>
      <div class="sec h">🧰 ของบนโต๊ะ</div>
      ${X.parts.filter(([k]) => k !== "cauldron").map(([k, l]) => SX.row("", `<span class="ic">${{ rack: "🗄", pipes: "🔧", liquid: "💧" }[k] || "🔧"}</span>`, k === "liquid" ? `${l} (โมเดลของเกม ยังไม่แน่ใจว่าพอดีหม้อ)` : `${l} (แบบห้องเรียนปรุงยา)`, `${s.parts[k].on ? "มี" : "ไม่มี"}${st[k] && !ok(st[k]) ? ` · ⚠️ ${esc(st[k])}` : ""}`, SX.sw(s.parts[k].on, `data-pp="pon" data-k="${k}"`), false)).join("")}
      <div class="sec h">↔️ ขยับ (ถ้าลอย จม หรือเบี้ยว)</div>
      <div class="pp-chips">${partList.map(([k, l]) => `<span class="pp-chip ${part === k ? "on" : ""}" data-pp="part" data-v="${k}">${esc(l)}</span>`).join("")}</div>
      ${o.on ? `${nudge("z", [-20, -5, -1, -0.1, 0.1, 1, 5, 20], "สูง/ต่ำ", "")}${nudge("fwd", [-20, -5, -1, -0.1, 0.1, 1, 5, 20], "หน้า/หลัง", "")}${nudge("side", [-20, -5, -1, -0.1, 0.1, 1, 5, 20], "ซ้าย/ขวา", "")}${nudge("yaw", [-90, -15, -1, -0.1, 0.1, 1, 15, 90], "หมุน", "°")}
      <div class="pp-tip">หน่วยเป็นซม. · กดแล้ว${esc(lbl(partList, part))}ขยับในเกมทันที · หน้า = ฝั่งที่คนยืนปรุง</div>
      <div class="pp-chips"><span class="pp-chip" data-pp="preset">↩ ตำแหน่งเริ่มต้น</span><span class="pp-chip" data-pp="respawn">🔄 วางใหม่</span></div>` : `<div class="pp-tip">${esc(lbl(partList, part))}ปิดอยู่</div>`}
      ${find}`;
  }
  // ---------------- 🧍 ท่าทาง ----------------
  function animTab() {
    const rows = (X.anims || []).map((a) => `<div class="rw pp-row ${slot === a.k ? "pp-sel" : ""}"><span class="ic">🧍</span><div class="t"><div class="a">${esc(a.label)}</div><div class="b">${a.path ? esc(a.name) : "ไม่เล่นท่า"}${a.isDef ? " (ค่าเริ่มต้น)" : ""}</div></div>
      <button class="btn sm" data-pp="atry" data-k="${a.k}" title="ลองบนตัวฉัน" ${a.path ? "" : "disabled"}>▶</button><button class="btn sm" data-pp="apick" data-k="${a.k}" title="เลือกท่าใหม่">🔍</button><button class="btn sm" data-pp="adef" data-k="${a.k}" title="ค่าเริ่มต้น">↩</button><button class="btn sm d" data-pp="aoff" data-k="${a.k}" title="ไม่เล่นท่า">✕</button></div>`).join("");
    const S = X.search || { q: "", list: [] }, sl = (X.anims || []).find((a) => a.k === slot);
    const res = S.list.map(([p, n]) => `<div class="rw pp-row"><span class="ic">🎞</span><div class="t"><div class="a">${esc(n)}</div><div class="b pp-path">${esc(p)}</div></div><button class="btn sm" data-pp="rtry" data-p="${esc(p)}">▶</button>${sl ? `<button class="btn sm pp-use" data-pp="ruse" data-p="${esc(p)}">ใช้</button>` : ""}</div>`).join("");
    const secs = X.secs || {};
    return `<div class="pp-tip">กด ▶ ลองท่าบนตัวเอง · 🔍 เลือกจังหวะแล้วค้นท่าจากไฟล์เกม (เช่น <b>potion</b>, <b>stir</b>, <b>cauldron</b>, <b>drink</b>) แล้วกด "ใช้" · ผู้เล่นเห็นท่าใหม่ทันที</div>
      ${rows}
      <div class="sec h">🔍 ค้นท่าจากไฟล์เกม${sl ? ` · กำลังเลือก: ${esc(sl.label)}` : ""}</div>
      <div class="pp-chips"><span class="pp-chip on" data-pp="search">🔍 ${S.q ? `ค้น "${esc(S.q)}" ใหม่` : "พิมพ์คำค้น"}</span>${["potion", "stir", "cauldron", "drink"].map((q) => `<span class="pp-chip" data-pp="q" data-v="${q}">${q}</span>`).join("")}</div>
      ${S.q ? res || `<div class="empty">ไม่เจอท่าที่มีคำว่า "${esc(S.q)}"</div>` : `<div class="empty">มีท่าในเกม ${S.total || 0} ท่า</div>`}
      <div class="sec h">⏱ เวลาท่า</div>
      ${SX.row(`data-pp="sec" data-k="enterSec"`, `<span class="ic">🚶</span>`, "เดินเข้าโต๊ะนานกี่วิ (แล้วเริ่มคนหม้อ)", `${secs.enterSec} วิ`, `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="sec" data-k="stirSec"`, `<span class="ic">🥄</span>`, "ใส่วัตถุดิบนานกี่วิ", `${secs.stirSec} วิ`, `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="sec" data-k="exitSec"`, `<span class="ic">🚪</span>`, "ออกจากโต๊ะนานกี่วิ", `${secs.exitSec} วิ`, `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="sec" data-k="drinkSec"`, `<span class="ic">🧪</span>`, "ดื่มยานานกี่วิ", `${secs.drinkSec} วิ`, `<span class="ch">›</span>`)}`;
  }
  // ---------------- 🫧 เอฟเฟค (v1.2.0) ----------------
  function sfxRows() {
    const Z = X.sfx || { on: true, vol: 70 };
    return `<div class="sec h">🔊 เสียงหน้าโต๊ะปรุงยา (ทุกคนได้ยินในเครื่องตัวเอง)</div>
      ${SX.row("", `<span class="ic">🔊</span>`, "เสียงเปิดโต๊ะ / น้ำเดือด / คลิก / ปรุง / เก็บ / ปิด", Z.on ? `เปิด · ${Z.vol}%` : "ปิด", SX.sw(!!Z.on, `data-pp="sfxon" data-v="${Z.on ? "off" : "on"}"`), false)}
      ${SX.row(`data-pp="sfxvol"`, `<span class="ic">🎚</span>`, "ระดับเสียง", `${Z.vol}%`, `<span class="ch">›</span>`)}`;
  }
  function fxTab() {
    const F = X.fx || {};
    if (!F.on) return `${sfxRows()}<div class="pp-warn">⚠️ เซิร์ฟไม่มีระบบเอฟเฟค (Fx) · ต้องใช้ ArcaneMP รุ่นใหม่</div>`;
    const slotRow = (k, ic, title, path, name) => `<div class="rw pp-row"><span class="ic">${ic}</span><div class="t"><div class="a">${title}</div><div class="b">${path ? esc(name) : "ไม่มี"}</div></div>
      <button class="btn sm" data-pp="ftry" data-k="${k}" ${path ? "" : "disabled"} title="ลองตรงหม้อ">▶</button><button class="btn sm d" data-pp="foff" data-k="${k}" ${path ? "" : "disabled"} title="ปิด">✕</button></div>`;
    const res = (F.list || []).map(([p, n], i) => `<div class="rw pp-row"><span class="ic">✨</span><div class="t"><div class="a">${i + 1}. ${esc(n)}</div><div class="b pp-path">${esc(p)}</div></div>
      <button class="btn sm" data-pp="rfx" data-p="${esc(p)}" title="ลองตรงหม้อ">▶</button><button class="btn sm pp-use" data-pp="fuse" data-k="boil" data-p="${esc(p)}">น้ำเดือด</button><button class="btn sm pp-use" data-pp="fuse" data-k="burst" data-p="${esc(p)}">ตอนใส่</button></div>`).join("");
    return `<div class="pp-tip">เอฟเฟคใช้รายชื่อจากตัวเกม (${F.total || 0} ตัว) · ไปยืนใกล้โต๊ะ${F.near ? ` (ใกล้สุดตอนนี้: <b>${esc(F.near)}</b>)` : " <b>(ตอนนี้ไม่มีโต๊ะใกล้ ▶ จะยังไม่ขึ้น)</b>"} แล้วกด ▶ เอฟเฟคขึ้นตรงหม้อ 5 วิ · ชอบตัวไหนกด "น้ำเดือด" หรือ "ตอนใส่"</div>
      ${slotRow("boil", "🫧", "น้ำเดือดในหม้อ (ตลอดเวลา ทุกคนเห็น)", F.boil, F.boilName)}
      ${slotRow("burst", "💥", "ตอนใส่วัตถุดิบ (พุ่งแวบเดียว)", F.burst, F.burstName)}
      <div class="sec h">↕️ ตำแหน่ง / ขนาด</div>
      <div class="pp-nudge"><span>สูงจากหม้อ (${F.boilZ})</span>${[-20, -5, 5, 20].map((v) => `<button class="btn sm" data-pp="fz" data-v="${v}">${v > 0 ? "+" : ""}${v}</button>`).join("")}</div>
      ${SX.row(`data-pp="fnum" data-k="boilScale"`, `<span class="ic">🔍</span>`, "ขนาดน้ำเดือด", `×${F.boilScale}`, `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="fnum" data-k="repeatSec"`, `<span class="ic">🔁</span>`, "เล่นซ้ำทุกกี่วิ (ถ้าเดือดแป๊บเดียวแล้วหาย)", F.repeatSec ? `${F.repeatSec} วิ` : "ไม่เล่นซ้ำ (0)", `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="fnum" data-k="burstScale"`, `<span class="ic">💥</span>`, "ขนาดตอนใส่วัตถุดิบ", `×${F.burstScale}`, `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="fnum" data-k="burstSec"`, `<span class="ic">⏱</span>`, "ตอนใส่วัตถุดิบ นานกี่วิ", `${F.burstSec} วิ`, `<span class="ch">›</span>`)}
      <div class="sec h">🔍 ${F.q ? `ค้น "${esc(F.q)}"` : "ชื่อเกี่ยวกับหม้อ / น้ำเดือด"}</div>
      <div class="pp-chips"><span class="pp-chip on" data-pp="fsearch">🔍 พิมพ์คำค้น</span>${["", "bubble", "boil", "cauldron", "potion", "steam", "smoke", "green"].map((q) => `<span class="pp-chip ${(F.q || "") === q ? "on" : ""}" data-pp="fq" data-v="${q}">${q || "แนะนำ"}</span>`).join("")}</div>
      ${res || `<div class="empty">ไม่เจอเอฟเฟคที่ตรงคำค้น</div>`}
      ${sfxRows()}`;
  }
  const FXN = { boilScale: ["ขนาดน้ำเดือด", "เท่า", 0.1, 10], repeatSec: ["เล่นน้ำเดือดซ้ำทุกกี่วิ", "วินาที (0 = ไม่ซ้ำ)", 0, 600], burstScale: ["ขนาดตอนใส่วัตถุดิบ", "เท่า", 0.1, 10], burstSec: ["ตอนใส่วัตถุดิบ นานกี่วิ", "วินาที", 0.5, 30] };
  const SECS = { enterSec: ["เวลาเดินเข้าโต๊ะ", 0, 15], stirSec: ["เวลาใส่วัตถุดิบ", 0, 30], exitSec: ["เวลาออกจากโต๊ะ", 0, 15], drinkSec: ["เวลาดื่มยา", 0.5, 15] };
  // ---------------- v1.13.0 📜 สูตร ----------------
  // v1.16.0 รูปที่เพิ่งเพิ่มเข้าคลังกระเป๋า (ยังไม่ restart) ไฟล์ยังไม่ถึงเครื่องผู้เล่น: ให้เมนูกระเป๋าหาที่อยู่ให้ (PKBagImg) · โหลดไม่ได้ = ไอคอนแทนรูปแตก
  const BAGUI = "/Portkey_Bag/ui/";
  const src = (u) => (u && u.startsWith(BAGUI) && typeof window.PKBagImg === "function" ? window.PKBagImg(u.slice(BAGUI.length)) : u);
  document.addEventListener("error", (e) => {
    const im = e.target;
    if (!im || im.tagName !== "IMG" || !im.classList.contains("pp-img")) return;
    const sp = document.createElement("span"); sp.style.fontSize = `${Math.round((parseInt(im.style.width, 10) || 22) * 0.8)}px`; sp.textContent = im.dataset.fb || "🌿"; im.replaceWith(sp);
  }, true);
  const pic = (img, icon, px = 22) => (img ? `<img class="pp-img" src="${esc(src(img))}" data-fb="${esc(icon || "🌿")}" alt="" style="width:${px}px;height:${px}px;object-fit:contain;vertical-align:middle">` : `<span style="font-size:${Math.round(px * 0.8)}px">${esc(icon || "🌿")}</span>`);
  // v1.13.1 ช่องเลือกไอเท็มจากคลังกระเป๋า: DD ค้นได้ (data-search ของเมนู ADMIN) + ปุ่มหมวด แบบหน้าฟาร์ม
  const catName = (id) => { const c = (X.bagCats || []).find((x) => x[0] === id); return c ? `${c[2] || "📁"} ${c[1]}` : id === "other" ? "📦 อื่น ๆ" : id; };
  const itemCats = () => { const ids = [...new Set((X.bagItems || []).map((x) => x[4]))], order = (X.bagCats || []).map((c) => c[0]); return ids.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999)); };
  function itemPick(inR, link) {
    const L = X.bagItems || [], cat = itemCats().includes(icat) ? icat : "";
    const opt = (x) => `<option value="${esc(x[0])}">${inR.has(x[0]) ? "✓ " : ""}${esc(x[1])} (${esc(x[0])})</option>`;
    const body = cat ? L.filter((x) => x[4] === cat).map(opt).join("") : itemCats().map((c) => `<optgroup label="${esc(catName(c))}">${L.filter((x) => x[4] === c).map(opt).join("")}</optgroup>`).join("");
    const last = L.find((x) => x[0] === lastPick);
    return `<div class="pp-chips"><span style="opacity:.7;align-self:center">หมวด</span><span class="pp-chip ${cat ? "" : "on"}" data-pp="rcat" data-v="">ทั้งหมด</span>${itemCats().map((c) => `<span class="pp-chip ${c === cat ? "on" : ""}" data-pp="rcat" data-v="${esc(c)}">${esc(catName(c))}</span>`).join("")}</div>
      <div style="display:flex;align-items:center;gap:8px;margin:6px 0"><span title="ไอเท็มที่เพิ่งเลือก" style="flex:none">${last ? pic(last[3], last[2], 28) : "📦"}</span><select class="in" data-pp-isel="${link ? esc(link) : "1"}" data-search="1" style="flex:1;min-width:0;color-scheme:dark"><option value="">${link ? "(เลือกไอเท็มที่จะใช้ · พิมพ์ค้นได้)" : "(เลือกไอเท็มเพื่อใส่ในสูตร · พิมพ์ค้นได้)"}</option>${body}</select></div>`;
  }
  const fmtS = (n) => (n >= 60 ? `${Math.floor(n / 60)} นาที${n % 60 ? ` ${n % 60} วิ` : ""}` : `${n} วิ`);
  // v1.19.0 สูตร = ไอเท็มที่ได้ · ชื่อ รูป ผลตอนใช้ มาจากไอเท็มในกระเป๋า
  const RCAT = [["heal", "ฟื้นฟู"], ["fight", "ต่อสู้"], ["sp", "พิเศษ"]];
  function recipeTab() {
    const L = X.recipes || [];
    const r = L.find((x) => x.id === rsel) || L[0];
    const list = `<div class="pp-chips">${L.map((x) => `<span class="pp-chip ${r && x.id === r.id ? "on" : ""}" data-pp="rsel" data-v="${esc(x.id)}">${pic(x.img, x.icon, 20)} ${esc(x.label)}${x.problem ? " ⚠️" : x.off ? " ⛔" : x.changed ? " ✎" : ""}</span>`).join("")}
      <span class="pp-chip ${rnew ? "on" : ""}" data-pp="rnew">＋ สร้างสูตรใหม่</span></div>`;
    const pickNew = rnew ? `${(X.bagItems || []).length ? itemPick(new Set(L.map((x) => x.item)), "new") : `<div class="empty">ไม่เจอไอเท็ม${X.bag ? "" : " (ไม่พบ Portkey_Bag)"}</div>`}<div class="pp-tip">เลือกไอเท็มที่จะได้ตอนปรุงเสร็จ (✓ = มีสูตรอยู่แล้ว) แล้วค่อยใส่วัตถุดิบ</div>` : "";
    const top = `<div class="pp-tip">1 สูตร = ไอเท็ม 1 ชิ้นที่ได้ตอนปรุงเสร็จ · ชื่อ รูป และผลตอนใช้ มาจากไอเท็มในหน้า <b>ADMIN › กระเป๋า</b> · ⚠️ = ยังปรุงไม่ได้ · ⛔ = ปิดสูตร · ✎ = แก้จากค่าเริ่มต้น</div>
      ${X.cmdApi === false ? `<div class="pp-warn">⚠️ Portkey_Bag ยังเป็นรุ่นเก่า อ่านผลตอนใช้ของไอเท็มไม่ได้ (รัน update-all แล้ว restart Portkey_Bag)</div>` : ""}${list}${pickNew}`;
    if (!r) return `${top}<div class="empty">ยังไม่มีสูตร · กด ＋ สร้างสูตรใหม่</div>`;
    const ingRows = r.ings.map((g) => `<div class="rw pp-row"><span class="ic">${pic(g.img, g.icon)}</span><div class="t"><div class="a">${esc(g.label)} ×${g.n}</div><div class="b">${g.bait ? "⚠️ ยังไม่ได้ผูกไอเท็ม ใช้ปรุงยาไม่ได้ · เลือกไอเท็มที่แท็บ 🌿 เก็บของ หรือเปลี่ยนวัตถุดิบ" : `ไอเท็มในกระเป๋า: ${esc(g.item || "-")}`}${(g.alt || []).length ? ` · ใช้แทนได้: ${esc(g.alt.join(", "))}` : ""}</div></div>
        <button class="btn sm" data-pp="ringn" data-k="${esc(g.id)}" data-v="${g.n - 1}" title="ลด">−</button><button class="btn sm" data-pp="ringn" data-k="${esc(g.id)}" data-v="${g.n + 1}" title="เพิ่ม">＋</button><button class="btn sm" data-pp="ringask" data-k="${esc(g.id)}" data-v="${g.n}" data-l="${esc(g.label)}" title="พิมพ์จำนวน">✎</button><button class="btn sm d" data-pp="ringn" data-k="${esc(g.id)}" data-v="0" title="เอาออกจากสูตร">🗑</button></div>`).join("");
    const inR = new Set(r.ings.map((g) => g.item));
    const full = r.ings.length >= (X.ingMax || 4);
    const D = r.def, C = r.cmds;
    const fx = !C ? `<div class="pp-tip">อ่านผลตอนใช้ไม่ได้ (Portkey_Bag รุ่นเก่า)</div>`
      : r.noFx ? `<div class="pp-warn">⚠️ ไอเท็มนี้ยังไม่มีผลตอนใช้ ผู้เล่นได้ยาแต่ใช้ไม่ได้ · ตั้งที่ ADMIN › กระเป๋า › ${esc(r.item)} › คำสั่งคลิกขวา</div>`
      : C.map((c) => `<div class="rw pp-row"><span class="ic">✨</span><div class="t"><div class="a">${esc(c.name)}</div><div class="b">${esc(c.fx || "ไม่มีผล")}</div></div></div>`).join("");
    return `${top}
      <div class="sec h">${esc(r.label)}${r.off ? " · ⛔ ปิดอยู่" : ""}</div>
      ${r.problem ? `<div class="pp-warn">⚠️ ยังปรุงไม่ได้ (ผู้เล่นไม่เห็นสูตรนี้): ${esc(r.problem)}</div>` : ""}
      <div class="rw pp-row"><span class="ic" style="width:84px;height:84px;display:flex;align-items:center;justify-content:center">${pic(r.img, r.icon, 80)}</span><div class="t"><div class="a">${esc(r.label)}</div><div class="b">ปรุงเสร็จได้ไอเท็ม: ${esc(r.item)}${r.img ? "" : " · ยังไม่มีรูป (ตั้งที่หน้ากระเป๋า)"}</div></div>
        <button class="btn sm" data-pp="plink" title="เปลี่ยนไอเท็มที่ได้">🔄 เปลี่ยนไอเท็ม</button><button class="btn sm d" data-pp="rdel" title="ลบสูตรนี้">🗑 ลบสูตร</button></div>
      ${psel === r.id ? `${itemPick(new Set([r.item]), "potion")}<div class="pp-tip">เลือกไอเท็ม = ปรุงเสร็จแล้วได้ชิ้นนั้นแทน (ชื่อ รูป ผลตอนใช้ เปลี่ยนตาม)</div>` : ""}
      <div class="sec h">✨ ผลตอนใช้ (ตั้งในหน้ากระเป๋า)</div>
      ${fx}
      ${D ? `<div class="pp-tip">📜 <b>ค่าเริ่มต้น:</b> ${esc(D.ings)} · ${fmtS(D.secs)} · ได้ ${D.yield} ขวด${r.changed ? `<br>ตอนนี้ต่างจากค่าเริ่มต้น` : `<br>ตอนนี้ตรงกับค่าเริ่มต้น`}</div>` : ""}
      <div class="sec h">🌿 วัตถุดิบที่ใช้ (${r.ings.length}/${X.ingMax || 4})</div>
      ${ingRows || `<div class="pp-warn">⚠️ ยังไม่มีวัตถุดิบ · เลือกจากคลังด้านล่าง</div>`}
      <div class="sec h">＋ เพิ่มวัตถุดิบจากคลังไอเท็มในกระเป๋า</div>
      ${full ? `<div class="pp-warn">ครบ ${X.ingMax || 4} ชนิดแล้ว · เอาออกก่อนถึงจะเพิ่มชนิดใหม่ได้ (กดไอเท็มที่มีในสูตรแล้ว = +1)</div>` : ""}
      ${(X.bagItems || []).length ? itemPick(inR) : `<div class="empty">ไม่เจอไอเท็ม${X.bag ? "" : " (ไม่พบ Portkey_Bag)"}</div>`}
      <div class="pp-tip">เลือกไอเท็ม = ใส่ในสูตร 1 ชิ้น · เลือกตัวที่มี ✓ (อยู่ในสูตรแล้ว) = +1 · ไอเท็มในกระเป๋าทั้งหมด ${(X.bagItems || []).length} อย่าง</div>
      <div class="sec h">⚙️ ตั้งค่าสูตร</div>
      ${SX.row(`data-pp="rnum" data-k="secs"`, `<span class="ic">⏱</span>`, "เวลาปรุง", fmtS(r.secs), `<span class="ch">›</span>`)}
      ${SX.row(`data-pp="rnum" data-k="yield"`, `<span class="ic">🧪</span>`, "ได้กี่ขวด", `${r.yield} ขวด`, `<span class="ch">›</span>`)}
      <div class="pp-chips"><span style="opacity:.7;align-self:center">หมวดในการ์ดโต๊ะปรุงยา</span>${RCAT.map(([k, l]) => `<span class="pp-chip ${r.cat === k ? "on" : ""}" data-pp="rkind" data-v="${k}">${l}</span>`).join("")}</div>
      <div class="pp-chips"><span class="pp-chip ${r.off ? "" : "on"}" data-pp="roff">${r.off ? "⛔ ปิดสูตร · กดเพื่อเปิด" : "✅ เปิดสูตร · กดเพื่อปิด"}</span>${D && r.changed ? `<span class="pp-chip" data-pp="rreset">↩ กลับเป็นค่าเริ่มต้น</span>` : ""}</div>`;
  }
  // ---------------- v1.14.0 🌿 เก็บของในแมพ ----------------
  const FNUM = { shuffleMin: ["🔀", "สลับจุดทั้งหมดทุก", "นาที", 5, 1440], restHours: ["💤", "พักจุดที่เพิ่งถูกเก็บ", "ชั่วโมง", 0, 48], awayM: ["↔️", "จุดใหม่ห่างจากจุดที่เพิ่งเก็บอย่างน้อย", "เมตร", 0, 5000], playerM: ["🧍", "ไม่เกิดใกล้ผู้เล่นในระยะ", "เมตร", 0, 1000] };
  function forageTab() {
    const F = X.forage || { kinds: [] };
    if (!F.api) return `<div class="pp-warn">⚠️ ArcaneMP ของเซิร์ฟยังไม่มีระบบจุดเก็บของ (LootSpots) ต้องอัปเดตโปรแกรมเซิร์ฟก่อน</div>`;
    const rng = (a, b) => (a === b ? a : `${a}–${b}`), bt = (pp, k, t, l) => `<button class="btn sm" data-pp="${pp}" data-k="${esc(k)}" title="${t}">${l}</button>`;
    const rows = F.kinds.map((x) => `<div class="rw pp-row ${fsel === x.k || fmore === x.k ? "pp-sel" : ""}"><span class="ic">${x.linked ? pic(x.img, "🌿", 30) : "🌿"}</span><div class="t"><div class="a">${esc(x.label)}</div><div class="b">${x.linked ? `ไอเท็ม: ${esc(x.item)} · เปิด ${x.open} กอ จาก ${x.total} จุด · กอละ ${rng(x.cmin, x.cmax)} อัน ในวง ${x.rad} ม. · ได้อันละ ${rng(x.min, x.max)} ชิ้น` : "⚠️ ยังไม่ได้เลือกไอเท็ม · ยังไม่เกิดในแมพ กด 🔗 เพื่อเลือก"}</div></div>
      ${bt("fglink", x.k, "เลือกไอเท็มในกระเป๋า", "🔗 ไอเท็ม")}${bt("fgmore", x.k, "ตั้งค่าชนิดนี้", "⚙️")}${x.linked ? bt("fggo", x.k, "วาร์ปไปกอถัดไป", "📍") : ""}</div>
      ${fsel === x.k ? itemPick(new Set([x.item]), x.k) : ""}
      ${fmore === x.k ? `<div class="pp-chips">${[["pct", `เปิด ${x.pct}% ของจุด`], ["cmin", `กอละน้อยสุด ${x.cmin}`], ["cmax", `กอละมากสุด ${x.cmax}`], ["rad", `วงกว้างจากกลาง ${x.rad} ม.`], ["min", `ได้อันละน้อยสุด ${x.min}`], ["max", `ได้อันละมากสุด ${x.max}`]].map(([f, l]) => `<span class="pp-chip" data-pp="fgk" data-k="${esc(x.k)}" data-f="${f}">✎ ${l}</span>`).join("")}</div>` : ""}`).join("");
    return `<div class="pp-tip">ผู้เล่นกด <b>F</b> เก็บวัตถุดิบจากจุดของเกมในแมพใหญ่ เข้ากระเป๋า F5 · เกิดเป็นกอ เก็บหมดกอแล้ว<b>ย้ายไปที่อื่น</b>ทันที ยืนเฝ้าที่เดิมไม่ได้</div>
      <div class="pp-chips"><span class="pp-chip ${F.on ? "on" : ""}" data-pp="fgon" data-v="1">เปิด</span><span class="pp-chip ${F.on ? "" : "on"}" data-pp="fgon" data-v="">ปิด</span>${F.ready ? `<span class="pp-chip" data-pp="fgshuf">🔀 ย้ายจุดทั้งหมดตอนนี้</span>` : ""}</div>
      ${F.on && !F.ready ? `<div class="pp-warn">⚠️ ไม่พบจุดเก็บของในเกม</div>` : ""}
      ${F.ready ? `<div class="sec h">🌿 วัตถุดิบ · เก็บไปแล้ว ${F.picked} ครั้ง · สลับจุดอีก ${F.next} นาที</div>${rows}
      <div class="pp-tip">🔗 เลือกไอเท็ม (ใช้ทั้งเก็บของและทุกสูตร) · ⚙️ ตั้ง % จำนวนต่อกอ ระยะ · % ยิ่งน้อยยิ่งหายาก (0 = ปิดชนิดนี้)</div>` : ""}
      <div class="sec h">⚙️ การเกิด</div>
      ${Object.entries(FNUM).map(([k, [ic, t, u]]) => SX.row(`data-pp="fgnum" data-k="${k}"`, `<span class="ic">${ic}</span>`, t, `${F[k]} ${u}`, `<span class="ch">›</span>`)).join("")}`;
  }
  const RNUM = { secs: ["เวลาปรุง", "วินาที", 0, 86400], yield: ["ได้กี่ขวด", "ขวด", 1, 99] };
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="pp">${tabs()}${tab === "pot" ? potTab() : tab === "fx" ? fxTab() : tab === "anim" ? animTab() : tab === "recipe" ? recipeTab() : tab === "forage" ? forageTab() : tableTab()}</div>`;
  }
  // ---------------- คลิก ----------------
  function click(e) {
    const el = e.target.closest && e.target.closest("[data-pp]");
    if (!el || !X) return false;
    const a = el.dataset.pp, d0 = el.dataset;
    const s = (X.stations || []).find((x) => x.id === d0.id);
    if (a === "tab") { tab = d0.v; SX.renderAll(); return true; }
    const rc = (X.recipes || []).find((x) => x.id === rsel) || (X.recipes || [])[0];
    if (a === "rsel") { rsel = d0.v; psel = ""; SX.renderAll(); return true; }
    if (a === "rnew") { rnew = !rnew; SX.renderAll(); return true; }
    if (rc) {
      if (a === "plink") { psel = psel === rc.id ? "" : rc.id; SX.renderAll(); return true; }
      if (a === "rdel") { SX.askText("ลบสูตร", `ลบสูตร "${rc.label}"? (ไอเท็มในกระเป๋าไม่หาย · ยาที่ค้างในหม้อยังเก็บได้)`, null, () => { rsel = ""; act("recipeEdit", { id: rc.id, del: true }); }, { ok: "ลบสูตร" }); return true; }
      if (a === "ringn") { act("recipeEdit", { id: rc.id, ing: d0.k, n: Number(d0.v) }); return true; }
      if (a === "ringask") { askNum(`จำนวน ${d0.l}`, Number(d0.v), "ชิ้น (0 = เอาออก)", 0, 99, (n) => act("recipeEdit", { id: rc.id, ing: d0.k, n })); return true; }
      if (a === "rnum" && RNUM[d0.k]) { const [t, u, lo, hi] = RNUM[d0.k]; askNum(t, rc[d0.k], u, lo, hi, (n) => act("recipeEdit", { id: rc.id, [d0.k]: n })); return true; }
      if (a === "rkind") { act("recipeEdit", { id: rc.id, cat: d0.v }); return true; }
      if (a === "roff") { act("recipeEdit", { id: rc.id, off: !rc.off }); return true; }
      if (a === "rreset") { SX.askText("กลับเป็นค่าเริ่มต้น", `ตั้ง "${rc.label}" กลับเป็นค่าเริ่มต้น? (วัตถุดิบ เวลา ขวด หมวด)`, null, () => act("recipeEdit", { id: rc.id, reset: true }), { ok: "กลับค่าเริ่มต้น" }); return true; }
    }
    if (a === "fgon") { act("forage", { on: !!d0.v }); return true; }
    if (a === "fgshuf") { act("forage", { shuffle: true }); return true; }
    if (a === "fggo") { act("forage", { go: d0.k }); return true; }
    if (a === "fgnum" && FNUM[d0.k]) { const [, t, u, lo, hi] = FNUM[d0.k]; askNum(t, (X.forage || {})[d0.k], u, lo, hi, (n) => act("forage", { [d0.k]: n })); return true; }
    if (a === "fglink") { fsel = fsel === d0.k ? "" : d0.k; fmore = ""; SX.renderAll(); return true; }
    if (a === "fgmore") { fmore = fmore === d0.k ? "" : d0.k; fsel = ""; SX.renderAll(); return true; }
    if (a === "fgk") {
      const x = ((X.forage || {}).kinds || []).find((y) => y.k === d0.k), f = d0.f;
      const D = { pct: ["เปิดกี่ % ของจุดทั้งหมด", "% (0 = ปิด)", 0, 100], cmin: ["กอละน้อยสุด", "อัน (รวมตัวกลาง)", 1, 6], cmax: ["กอละมากสุด", "อัน (รวมตัวกลาง)", 1, 6], rad: ["ห่างจากตัวกลางได้ไม่เกิน", "เมตร", 2, 30], min: ["ได้น้อยสุดต่ออัน", "ชิ้น", 1, 50], max: ["ได้มากสุดต่ออัน", "ชิ้น", 1, 50] }[f];
      if (x && D) askNum(`${x.label}: ${D[0]}`, x[f], D[1], D[2], D[3], (n) => act("forage", { kind: x.k, [f]: n }));
      return true;
    }
    if (a === "rcat") { icat = d0.v; SX.renderAll(); return true; }
    if (a === "add") { SX.askText("วางโต๊ะปรุงยา", "ตั้งชื่อโต๊ะ (เว้นว่างได้) · โต๊ะจะขึ้นตรงหน้าคุณ", "", (t) => act("stationAdd", { name: t }), { max: 30, ok: "วางตรงนี้" }); return true; }
    if (a === "radius") { askNum("ระยะกดปุ่มที่โต๊ะ", X.radiusM, "เมตร", 1, 20, (n) => act("settings", { radiusM: n })); return true; }
    if (a === "maxb") { askNum("ปรุงพร้อมกันได้กี่หม้อ", X.maxBrews, "หม้อ", 1, 10, (n) => act("settings", { maxBrews: n })); return true; }
    if (s) {
      if (a === "pot") { sel = s.id; tab = "pot"; SX.renderAll(); return true; }
      if (a === "name") { SX.askText("ชื่อโต๊ะ", "", s.name, (t) => { if (!t) return false; act("stationEdit", { id: s.id, name: t }); }, { value: s.name, max: 30, ok: "บันทึก" }); return true; }
      if (a === "move") { SX.askText("ย้ายโต๊ะ", `ย้าย "${s.name}" มาตรงหน้าคุณ?`, null, () => act("stationEdit", { id: s.id, moveHere: true }), { ok: "ย้ายมาตรงนี้" }); return true; }
      if (a === "go") { act("stationGo", { id: s.id }); return true; }
      if (a === "del") { SX.askText("ลบโต๊ะปรุงยา", `ลบ "${s.name}"? (ยาที่ผู้เล่นปรุงอยู่ไม่หาย เก็บที่โต๊ะอื่นได้)`, null, () => act("stationDel", { id: s.id }), { ok: "ลบ", danger: true }); return true; }
      if (a === "sel") { sel = s.id; SX.renderAll(); return true; }
    }
    const cur = stOf();
    if (cur) {
      const pn = /^pot[2-4]$/.test(part) ? Number(part[3]) : 0;
      if (a === "caul") { act("stationEdit", pn ? { id: cur.id, pot: pn, cauldron: d0.v } : { id: cur.id, cauldron: d0.v }); return true; }
      if (a === "padd") { act("stationEdit", { id: cur.id, addPot: true }); return true; }
      if (a === "pdel") { const n = Number(d0.v); SX.askText("ลบหม้อ", `ลบหม้อ ${n} ของ "${cur.name}"?`, null, () => { if (part === `pot${n}`) part = "cauldron"; act("stationEdit", { id: cur.id, delPot: n }); }, { ok: "ลบ" }); return true; }
      if (a === "pon") { act("stationEdit", { id: cur.id, part: d0.k, on: !cur.parts[d0.k].on }); return true; }
      if (a === "part") { part = d0.v; SX.renderAll(); return true; }
      if (a === "nudge") { act("stationEdit", { id: cur.id, part, nudge: { [d0.k]: Number(d0.v) } }); return true; }
      if (a === "preset") { act("stationEdit", { id: cur.id, part, reset: true }); return true; }
      if (a === "respawn") { act("stationEdit", { id: cur.id, respawn: true }); return true; }
      if (a === "boil") { act("stationEdit", { id: cur.id, boil: d0.v }); return true; }
      if (a === "tmove") { act("stationEdit", { id: cur.id, move: { [d0.k]: Number(d0.v) } }); return true; }
      if (a === "tmoveask") { askNum(`ขยับโต๊ะ ${d0.l}`, 0, "ซม. (ลบ = อีกทาง · ทศนิยมได้ เช่น 0.3)", -500, 500, (n) => act("stationEdit", { id: cur.id, move: { [d0.k]: n } })); return true; }
      if (a === "tturnask") { askNum("หมุนโต๊ะ", 0, "องศา (ลบ = หมุนอีกทาง · ทศนิยมได้)", -360, 360, (n) => act("stationEdit", { id: cur.id, turn: n })); return true; }
      if (a === "nudgeask") { const isYaw = d0.k === "yaw"; askNum(`ขยับ${/^pot[2-4]$/.test(part) ? `หม้อ ${part[3]}` : lbl(X.parts, part)} ${d0.l}`, 0, isYaw ? "องศา (ทศนิยมได้)" : "ซม. (ทศนิยมได้)", isYaw ? -360 : -500, isYaw ? 360 : 500, (n) => act("stationEdit", { id: cur.id, part, nudge: { [d0.k]: n } })); return true; }
      if (a === "tturn") { act("stationEdit", { id: cur.id, turn: Number(d0.v) }); return true; }
      if (a === "tface") { act("stationEdit", { id: cur.id, faceMe: true }); return true; }
      if (a === "mdl") { act("stationEdit", { id: cur.id, model: d0.v }); return true; }
      if (a === "muse") { act("stationEdit", d0.k === "cauldronPath" && pn ? { id: cur.id, pot: pn, cauldronPath: d0.p } : { id: cur.id, [d0.k === "cauldronPath" ? "cauldronPath" : "modelPath"]: d0.p }); return true; }
    }
    if (a === "atry") { act("animTry", { slot: d0.k }); return true; }
    if (a === "apick") { slot = d0.k; SX.renderAll(); if (!(X.search || {}).q) SX.askText("ค้นท่าจากไฟล์เกม", "พิมพ์ภาษาอังกฤษ เช่น potion, stir, cauldron, drink", "", (t) => { if (!t) return false; act("animSearch", { q: t }); }, { max: 60, ok: "ค้น" }); return true; }
    if (a === "adef") { act("animSet", { slot: d0.k, reset: true }); return true; }
    if (a === "aoff") { act("animSet", { slot: d0.k, off: true }); return true; }
    if (a === "search") { SX.askText("ค้นท่าจากไฟล์เกม", "พิมพ์ภาษาอังกฤษ เช่น potion, stir, cauldron, drink", (X.search || {}).q || "", (t) => { if (!t) return false; act("animSearch", { q: t }); }, { value: (X.search || {}).q || "", max: 60, ok: "ค้น" }); return true; }
    if (a === "q") { act("animSearch", { q: d0.v }); return true; }
    if (a === "msearch") { SX.askText("ค้นโมเดลจากไฟล์เกม", "พิมพ์ภาษาอังกฤษ เช่น table, potion, cauldron, desk", (X.msearch || {}).q || "", (t) => { if (!t) return false; act("modelSearch", { q: t }); }, { value: (X.msearch || {}).q || "", max: 60, ok: "ค้น" }); return true; }
    if (a === "mq") { act("modelSearch", { q: d0.v }); return true; }
    if (a === "rtry") { act("animTry", { path: d0.p }); return true; }
    if (a === "ruse") { if (!slot) { SX.toast("กด 🔍 ที่จังหวะที่จะเปลี่ยนก่อน", false); return true; } act("animSet", { slot, path: d0.p }); return true; }
    if (a === "ftry") { act("fxTry", { slot: d0.k }); return true; }
    if (a === "foff") { act("fxSet", { slot: d0.k, off: true }); return true; }
    if (a === "rfx") { act("fxTry", { path: d0.p }); return true; }
    if (a === "fuse") { act("fxSet", { slot: d0.k, path: d0.p }); return true; }
    if (a === "fz") { act("fxNum", { nudgeZ: Number(d0.v) }); return true; }
    if (a === "fnum" && FXN[d0.k]) { const [t, u, lo, hi] = FXN[d0.k]; askNum(t, (X.fx || {})[d0.k], u, lo, hi, (n) => act("fxNum", { [d0.k]: n })); return true; }
    if (a === "sfxon") { act("sfx", { on: d0.v === "on" }); return true; }
    if (a === "sfxvol") { askNum("ระดับเสียงหน้าโต๊ะปรุงยา", (X.sfx || {}).vol, "% (0–100)", 0, 100, (n) => act("sfx", { vol: n })); return true; }
    if (a === "fq") { act("fxSearch", { q: d0.v }); return true; }
    if (a === "fsearch") { SX.askText("ค้นเอฟเฟคของเกม", "พิมพ์ภาษาอังกฤษ เช่น bubble, boil, steam, smoke, green", (X.fx || {}).q || "", (t) => { if (!t) return false; act("fxSearch", { q: t }); }, { value: (X.fx || {}).q || "", max: 60, ok: "ค้น" }); return true; }
    if (a === "sec" && SECS[d0.k]) { const [t, lo, hi] = SECS[d0.k]; askNum(t, (X.secs || {})[d0.k], "วินาที", lo, hi, (n) => act("secs", { [d0.k]: n })); return true; }
    return true;
  }
  // v1.13.1 ช่องเลือกไอเท็ม (DD) เปลี่ยน = ใส่ไอเท็มนั้นในสูตรที่เลือก
  function change(e) {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.ppIsel || !X) return false;
    const rc = (X.recipes || []).find((x) => x.id === rsel) || (X.recipes || [])[0], v = el.value;
    if (el.dataset.ppIsel === "new") { if (v) { rnew = false; rsel = v; act("recipeEdit", { create: v }); } return true; }   // v1.19.0
    if (el.dataset.ppIsel === "potion") { if (rc && v) { psel = ""; act("recipeEdit", { id: rc.id, potion: v }); } return true; }
    if (el.dataset.ppIsel !== "1") { if (v) { act("forage", { link: el.dataset.ppIsel, item: v }); fsel = ""; } return true; }
    if (rc && v) { lastPick = v; act("recipeEdit", { id: rc.id, addItem: v }); }
    return true;
  }
  SX.registerPage(ID, { render, click, change, data(d) { X = d; return true; } });
})();
