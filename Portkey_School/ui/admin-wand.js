// =====================================================================
// Portkey_School v1.3.0: หน้า "ร้านไม้กายสิทธิ์" ในเมนู Home (sixski-admin)
//   📍 จุดร้าน · 🪄 ทรงไม้ · ✋ ด้าม (ชื่อ รหัส ราคา) · ⚙️ กติกา (ราคาไม้ เงิน/ไอเท็ม) · ❓ คำถาม · 👥 ใครมีไม้ + 🎁 แจกสกิน · 🔎 รหัสในเกม
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "wand";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  const $ = (id) => document.getElementById(id);
  let X = null, tab = "shop", sel = null, q = "", qsel = null;
  const opt = (v, cur, label) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(label)}</option>`;
  const cn = () => (X.rule.cur === "s" ? X.sName : X.gName);
  const listOf = () => (tab === "handles" ? X.handles : X.styles);
  const NEW = () => ({ key: "", name: "", price: 0, on: true, colors: [{ code: "", name: "", hex: "#6b4428" }] });

  const tabs = () => `<div class="tabs">${[["shop", "📍 จุดร้าน"], ["styles", "🪄 ทรงไม้"], ["handles", "✋ ด้าม"], ["rule", "⚙️ กติกา"], ["quiz", `❓ คำถาม (${X.quiz.questions.length})`], ["own", `👥 ใครมีไม้ (${X.owners.length})`], ["ids", "🔎 รหัสในเกม"]]
    .map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-wd="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  function shopTab() {
    const s = X.shop;
    return `<div class="sch-card"><div class="sch-h">จุดร้าน</div>
      <div class="sch-row"><span class="sch-lb">ชื่อร้าน</span><input class="in" id="wd-name" value="${esc(s.name)}" style="flex:1"></div>
      <div class="sch-row"><span class="sch-lb">ตำแหน่ง</span><span class="sch-tag">${s.set ? `X ${s.x} · Y ${s.y} · Z ${s.z}` : "ยังไม่ได้ตั้ง"}</span><button class="btn sm" data-wd="here">📍 ใช้จุดที่ฉันยืน</button></div>
      <div class="sch-row"><span class="sch-lb">แบบ</span><select id="wd-kind">${opt("npc", s.kind, "มี NPC คนขาย")}${opt("desk", s.kind, "โต๊ะกด F (ไม่มีคน)")}</select>
        <select id="wd-npc">${X.npcs.map(([id, l]) => opt(id, s.npc, l)).join("")}</select></div>
      <div class="sch-row"><span class="sch-lb">ระยะกด F</span><input class="in" type="number" min="1" max="10" step="0.5" id="wd-r" value="${esc(s.radiusM)}" style="width:80px"> เมตร
        <label class="sch-mu" style="margin-left:10px"><input type="checkbox" id="wd-on" ${s.on ? "checked" : ""}> เปิดร้าน</label></div>
      <div class="sch-row" style="justify-content:flex-end"><button class="btn p" data-wd="saveShop">💾 บันทึก</button></div>
      <div class="sch-mu">ผู้เล่นเดินไปที่ร้าน เห็นป้าย "F ร้าน ${esc(s.name)}" แล้วกด F${X.links.bag ? "" : ` · <b style="color:#e3b93c">ไม่เจอกระเป๋า (Portkey_Bag 2.7.0+) ไม้จะไม่ขึ้นในกระเป๋า</b>`}</div></div>`;
  }
  /** แท็บทรงไม้ / ด้าม ใช้ฟอร์มเดียวกัน */
  function partTab() {
    const list = listOf(), what = tab === "handles" ? "ด้าม" : "ทรงไม้";
    const cards = list.map((w) => `<div class="sch-wand ${sel === w.key ? "on" : ""}" data-wd="sel" data-v="${esc(w.key)}">${w.colors.map((c) => `<span class="sch-dot" style="background:${esc(c.hex)}"></span>`).join("")}
      <div style="flex:1"><b>${esc(w.name)}</b>${w.on ? "" : ` <span class="sch-mu">(ปิดขาย)</span>`}</div><span class="sch-tag">${esc(w.price)} ${esc(cn())}</span></div>`).join("");
    const w = sel === "new" ? NEW() : list.find((x) => x.key === sel);
    const row = (c, i) => `<div class="sch-row"><input class="in" id="wd-c-name-${i}" value="${esc(c.name)}" placeholder="ชื่อสี" style="flex:1;min-width:90px"><input class="in" id="wd-c-code-${i}" value="${esc(c.code)}" placeholder="${tab === "handles" ? "H001_M01" : "T001_M01"}" style="width:100px"><input type="color" id="wd-c-hex-${i}" value="${esc(c.hex)}" title="สีในภาพวาดหน้าร้าน">
      ${c.code && w.key ? `<button class="btn sm" data-wd="try" data-i="${i}">ลองถือ</button>` : ""}</div>`;
    const ed = w ? `<div class="sch-card"><div class="sch-h">${w.key ? `แก้ไข${what}` : `${what}ใหม่`}</div>
      <div class="sch-row"><span class="sch-lb">ชื่อ</span><input class="in" id="wd-p-name" value="${esc(w.name)}" style="flex:1"></div>
      <div class="sch-row"><span class="sch-lb">ราคา</span><input class="in" type="number" min="0" id="wd-p-price" value="${esc(w.price)}" style="width:90px"> ${esc(cn())}
        <label class="sch-mu" style="margin-left:10px"><input type="checkbox" id="wd-p-on" ${w.on ? "checked" : ""}> เปิดขาย</label></div>
      <div class="sch-lb">สีและรหัสในเกม</div>${[...w.colors, { code: "", name: "", hex: "#6b4428" }].map(row).join("")}
      <div class="sch-mu">ช่องรหัสว่าง = ไม่บันทึกสีนั้น · "ลองถือ" เปลี่ยนไม้ในมือคุณ 60 วินาที ถ้าไม่ตรงชื่อ ให้แก้รหัส</div>
      <div class="sch-row" style="justify-content:flex-end">${w.key ? `<button class="btn d sm" data-wd="del" data-v="${esc(w.key)}">🗑 เอาออกจากร้าน</button>` : ""}<button class="btn p" data-wd="save" data-v="${esc(w.key)}">💾 บันทึก</button></div></div>` : `<div class="sch-card sch-mu">กด${what}ทางซ้ายเพื่อแก้ชื่อ รหัส และราคา<br>ราคาไม้ = ราคาทรง + ราคาด้าม</div>`;
    return `<div class="sch-cols"><div><div class="sch-card">${cards}<div class="sch-row"><button class="btn" data-wd="sel" data-v="new">＋ เพิ่ม${what}</button></div></div></div><div>${ed}</div></div>`;
  }
  function idsTab() {
    const s = q.trim().toLowerCase(), l = X.ids.filter((x) => !s || x.toLowerCase().includes(s));
    return `<div class="sch-card"><div class="sch-h">ลองถือไม้จากรหัส</div>
      <div class="sch-row"><input class="in" id="wd-row" placeholder="T003_M01_H007_M02" style="flex:1"><button class="btn p" data-wd="tryRow">ลองถือ 60 วินาที</button></div>
      <div class="sch-mu">รหัสไม้ = รหัสทรง + _ + รหัสด้าม · ผลขึ้นในแชท</div></div>
      <div class="sch-card"><div class="sch-h">รหัสที่เกมรู้จัก (${X.ids.length})</div>
      <div class="sch-row"><button class="btn" data-wd="ask">🔎 ถามจากเกมของฉัน</button><input class="in" id="wd-q" placeholder="ค้นหารหัส" value="${esc(q)}" style="flex:1" autocomplete="off"></div>
      <div class="sch-ids">${l.slice(0, 400).map((x) => `<span class="sch-tag">${esc(x)}</span>`).join("") || `<span class="sch-mu">${X.ids.length ? "ไม่เจอรหัสนี้" : "ยังไม่มี กดปุ่มด้านบน"}</span>`}</div></div>`;
  }
  function ruleTab() {
    const r = X.rule, rnd = r.mode === "random", item = r.payBy === "item";
    const items = X.items.map((x) => opt(x.id, r.item, `${x.label} (${x.id})`)).join("") || opt("", "", "ไม่มีไอเท็มในกระเป๋า");
    return `<div class="sch-card"><div class="sch-h">วิธีได้ไม้</div>
      <label class="sch-ln"><input type="radio" name="wd-mode" value="random" ${rnd ? "checked" : ""}> ไม้เลือกเจ้าของ (ตอบคำถาม แล้วไม้เลือกชนิดไม้ แกน ความยาว และความยืดหยุ่นให้)</label>
      <label class="sch-ln"><input type="radio" name="wd-mode" value="buy" ${rnd ? "" : "checked"}> ผู้เล่นเลือกชนิดไม้ แกน และความยาวเอง (แบบเดิม)</label>
      <div class="sch-mu">ไม้เลือกเจ้าของ: ได้ไม้ทรง Classic สีเทาอมน้ำตาล อยากได้ทรงหรือด้ามอื่นให้ซื้อสกินที่ร้าน</div></div>
      <div class="sch-card"><div class="sch-h">ราคาไม้ (ไม้เลือกเจ้าของ) · ตอนนี้ ${esc(X.price)}</div>
      <label class="sch-ln"><input type="radio" name="wd-pay" value="money" ${item ? "" : "checked"}> จ่ายเงิน</label>
      <div class="sch-row"><select id="wd-cur">${opt("g", r.cur, X.gName)}${opt("s", r.cur, X.sName)}</select><input class="in" id="wd-price" type="number" min="0" value="${esc(r.price)}" style="width:90px"></div>
      <label class="sch-ln"><input type="radio" name="wd-pay" value="item" ${item ? "checked" : ""}> จ่ายเป็นไอเท็ม</label>
      <div class="sch-row"><select id="wd-item">${items}</select><span class="sch-lb">จำนวน</span><input class="in" id="wd-iqty" type="number" min="1" value="${esc(r.itemQty)}" style="width:70px"></div>
      <div class="sch-mu">ราคา 0 = ฟรี · ไม่พอจ่ายผู้เล่นเห็น "เตรียมเงินให้พอก่อน…" และกดต่อไม่ได้</div></div>
      <div class="sch-card"><div class="sch-h">กติกา</div>
      <div class="sch-mu">ต้องคัดสรรบ้านก่อนถึงจะเข้าร้านไม้ได้ · มีไม้ได้ 1 อันต่อตัวละคร · ตอบคำถามแล้วเปลี่ยนไม่ได้</div>
      <div class="sch-row"><span class="sch-lb">สุ่มคำถาม</span><input class="in" id="wd-draw" type="number" min="1" max="20" value="${esc(X.quiz.draw)}" style="width:70px"><span class="sch-mu">ข้อ จากคลัง ${X.quiz.questions.length} ข้อ</span></div>
      <label class="sch-ln"><input type="checkbox" id="wd-lock" ${r.lockCast ? "checked" : ""}> ยังไม่มีไม้ = ร่ายเวทไม่ได้ (รวมคลิกซ้าย)${X.links.skills ? "" : ` <b style="color:#e3b93c">(ต้องใช้ Portkey_Skills 1.5.0+)</b>`}</label>
      <label class="sch-ln"><input type="checkbox" id="wd-ne" ${r.needForEnroll ? "checked" : ""}> ต้องมีไม้ก่อนลงทะเบียนเรียน</label>
      <div class="sch-row" style="justify-content:flex-end"><button class="btn p" data-wd="saveRule">💾 บันทึก</button></div></div>`;
  }
  function quizTab() {
    const list = X.quiz.questions, cur = qsel === "new" ? { id: "", q: "", opts: [] } : list.find((x) => x.id === qsel);
    const tr = (k) => Object.entries(X.traits).map(([v, l]) => opt(v, k, l)).join("");
    const left = `<div class="sch-card" style="flex:1;min-width:260px"><div class="sch-row"><button class="btn p sm" data-wd="qsel" data-v="new">＋ เพิ่มคำถาม</button><button class="btn sm" data-wd="qreset">คืนค่าคำถามตั้งต้น</button></div>
      ${list.map((x, i) => `<div class="sch-ln ${x.id === qsel ? "on" : ""}" style="cursor:pointer" data-wd="qsel" data-v="${esc(x.id)}">${i + 1}. ${esc(x.q)}</div>`).join("") || `<div class="sch-mu">ยังไม่มีคำถาม</div>`}</div>`;
    if (!cur) return `<div class="sch-row" style="align-items:flex-start">${left}<div class="sch-card" style="flex:1"><div class="sch-mu">กดคำถามทางซ้ายเพื่อแก้ · แต่ละตัวเลือกผูกกับนิสัย 1 อย่าง ไม้จะเลือกตามนิสัยที่ตอบบ่อยสุด</div></div></div>`;
    const os = cur.opts.concat(Array.from({ length: Math.max(0, 6 - cur.opts.length) }, () => ({ t: "", k: "" })));
    return `<div class="sch-row" style="align-items:flex-start">${left}<div class="sch-card" style="flex:1.4;min-width:320px"><div class="sch-h">${cur.id ? "แก้คำถาม" : "คำถามใหม่"}</div>
      <input class="in" id="wd-qq" value="${esc(cur.q)}" placeholder="คำถาม" style="width:100%">
      ${os.map((o, i) => `<div class="sch-row"><input class="in" id="wd-qt-${i}" value="${esc(o.t)}" placeholder="ตัวเลือก ${i + 1}${i < 2 ? "" : " (เว้นว่างได้)"}" style="flex:1"><select id="wd-qk-${i}">${opt("", o.k, "นิสัย…")}${tr(o.k)}</select></div>`).join("")}
      <div class="sch-row" style="justify-content:flex-end">${cur.id ? `<button class="btn d" data-wd="qdel" data-v="${esc(cur.id)}">ลบ</button>` : ""}<button class="btn p" data-wd="qsave" data-v="${esc(cur.id)}">💾 บันทึก</button></div></div></div>`;
  }
  function ownTab() {
    const rows = X.owners.map((o) => `<tr><td>${esc(o.name)}</td><td>${esc(o.wand)}${o.got ? "" : ` <span class="sch-tag">ยังไม่ได้รับไม้</span>`}${o.look ? `<div class="sch-mu">${o.skin ? "สกิน " : ""}${esc(o.look)}</div>` : ""}</td><td><button class="btn sm d" data-wd="take" data-key="${esc(o.key)}" data-name="${esc(o.name)}">ล้างผล</button></td></tr>`).join("")
      || `<tr><td colspan="3" class="sch-mu">ยังไม่มีใครมีไม้</td></tr>`;
    const all = (l) => l.flatMap((x) => x.colors.map((c) => opt(c.code, "", `${x.name} ${c.name}`))).join("");
    return `<div class="sch-card"><div class="sch-h">🎁 แจกสกินไม้</div><div class="sch-row">
      <select id="wd-g-key">${X.online.map((p) => opt(p.key, "", p.name)).join("") || opt("", "", "ไม่มีผู้เล่นออนไลน์")}</select><select id="wd-g-style">${all(X.styles)}</select><select id="wd-g-handle">${all(X.handles)}</select>
      <button class="btn p" data-wd="give">🎁 ให้สกิน</button></div><div class="sch-mu">สกินเข้ากระเป๋าผู้เล่นทันที ไม่คิดเงิน</div></div>
      <div class="sch-card"><table class="sch-t"><tr><th>นักเรียน</th><th>ไม้</th><th></th></tr>${rows}</table>
      <div class="sch-mu">ล้างผล = ไม้หายจากกระเป๋า ผลที่ไม้เลือกถูกลบ และทำแบบทดสอบใหม่ได้ · สกินที่ซื้อไว้ยังอยู่ · ไม่คืนเงินอัตโนมัติ</div></div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="sch">${tabs()}${tab === "styles" || tab === "handles" ? partTab() : tab === "ids" ? idsTab() : tab === "rule" ? ruleTab() : tab === "quiz" ? quizTab() : tab === "own" ? ownTab() : shopTab()}</div>`;
  }
  function click(e) {
    const el = e.target.closest("[data-wd]");
    if (!el || el.disabled) return false;
    const d = el.dataset, a = d.wd;
    if (a === "tab") { tab = d.v; sel = null; q = ""; SX.renderAll(); return true; }
    if (a === "here") { act("shopHere", {}); return true; }
    if (a === "saveShop") { act("saveShop", { name: $("wd-name").value, kind: $("wd-kind").value, npc: $("wd-npc").value, radiusM: Number($("wd-r").value), on: $("wd-on").checked }); return true; }
    if (a === "sel") { sel = d.v; SX.renderAll(); return true; }
    if (a === "save") {
      const colors = [];
      for (let i = 0; $(`wd-c-code-${i}`); i++) { const code = $(`wd-c-code-${i}`).value.trim(); if (code) colors.push({ code, name: $(`wd-c-name-${i}`).value, hex: $(`wd-c-hex-${i}`).value }); }
      act("savePart", { kind: tab, key: d.v, name: $("wd-p-name").value, price: Number($("wd-p-price").value), on: $("wd-p-on").checked, colors });
      if (!d.v && colors.length) sel = null;
      return true;
    }
    if (a === "try") {   // ลองรหัสที่พิมพ์อยู่ในช่อง (ยังไม่ต้องบันทึก) คู่กับแบบแรกของอีกฝั่ง
      const code = $(`wd-c-code-${d.i}`).value.trim();
      act("tryRow", { row: tab === "handles" ? `${X.styles[0].colors[0].code}_${code}` : `${code}_${X.handles[0].colors[0].code}` });
      return true;
    }
    if (a === "tryRow") { act("tryRow", { row: $("wd-row").value.trim() }); return true; }
    if (a === "ask") { act("askIds", {}); return true; }
    if (a === "give") { act("giveSkin", { key: $("wd-g-key").value, style: $("wd-g-style").value, handle: $("wd-g-handle").value }); return true; }
    if (a === "del") { const kind = tab; SX.askText("เอาออกจากร้าน", "คนที่ซื้อไปแล้วยังใช้ได้", null, () => { act("delPart", { kind, key: d.v }); sel = null; }, { ok: "เอาออก", danger: true }); return true; }
    if (a === "saveRule") {
      const m = document.querySelector('input[name="wd-mode"]:checked');
      const pb = document.querySelector('input[name="wd-pay"]:checked');
      act("saveRule", { mode: m ? m.value : "random", payBy: pb ? pb.value : "money", cur: $("wd-cur").value, price: Number($("wd-price").value), item: $("wd-item").value,
        itemQty: Number($("wd-iqty").value), draw: Number($("wd-draw").value), lockCast: $("wd-lock").checked, needForEnroll: $("wd-ne").checked });
      return true;
    }
    if (a === "take") { SX.askText("ล้างผล", `ล้างผลไม้ของ ${d.name}? ไม้หายจากกระเป๋าและทำแบบทดสอบใหม่ได้ (ไม่คืนเงิน)`, null, () => act("takeWand", { key: d.key }), { ok: "ล้างผล", danger: true }); return true; }
    if (a === "qsel") { qsel = d.v; SX.renderAll(); return true; }
    if (a === "qsave") {
      const opts = [];
      for (let i = 0; $(`wd-qt-${i}`); i++) { const t = $(`wd-qt-${i}`).value.trim(); if (t) opts.push({ t, k: $(`wd-qk-${i}`).value }); }
      act("saveQuestion", { id: d.v, q: $("wd-qq").value, opts });
      if (!d.v) qsel = null;
      return true;
    }
    if (a === "qdel") { SX.askText("ลบคำถาม", "ลบคำถามนี้ออกจากคลัง?", null, () => { act("delQuestion", { id: d.v }); qsel = null; }, { ok: "ลบ", danger: true }); return true; }
    if (a === "qreset") { SX.askText("คืนค่าคำถามตั้งต้น", "คำถามที่แก้ไว้จะหายทั้งหมด แล้วใช้ 20 ข้อตั้งต้นแทน", null, () => { act("resetQuestions", {}); qsel = null; }, { ok: "คืนค่า", danger: true }); return true; }
    return false;
  }
  function input(e) {
    const t = e.target;
    if (t && t.id === "wd-q") {
      q = t.value; SX.renderAll();
      const el = $("wd-q"); if (el) { try { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } catch { /* ไม่เป็นไร */ } }
      return true;
    }
    return false;
  }
  SX.registerPage(ID, { render, click, input, data(d) { X = d; return true; } });
})();
