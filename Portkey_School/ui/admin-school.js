// =====================================================================
// Portkey_School v1.7.0: หน้า "ลงทะเบียนเรียน" ในเมนู Home (sixski-admin)
//   📍 จุดลงทะเบียน · 📚 หลักสูตร · 🗓 ช่วงเปิดลง · 🎓 เลื่อนชั้น · 📋 ใครลงอะไร
// หน้านี้แค่แสดงผลและส่งปุ่มที่กด สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "school";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  const $ = (id) => document.getElementById(id);
  const yl = (y) => (Number(y) >= 8 ? "จบแล้ว" : `Year ${y}`);
  let X = null, tab = "pts", yr = 1, q = "";

  const tabs = () => `${SX.links ? SX.links([["studenid", "🪪 ไปหน้าบัตรนักเรียน"]]) : ""}<div class="tabs">${[["pts", "📍 จุดลงทะเบียน"], ["cur", "📚 หลักสูตร"], ["time", "🗓 ช่วงเปิดลง"], ["up", `🎓 เลื่อนชั้น${X.pending.length ? ` (${X.pending.length})` : ""}`], ["who", "📋 ใครลงอะไร"]]
    .map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-sch="tab" data-v="${k}">${l}</button>`).join("")}</div>`;
  const opt = (v, cur, label) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(label)}</option>`;

  function ptsTab() {
    const cards = X.points.map((p) => {
      const subs = p.subjects === "all" ? null : p.subjects;
      const checks = X.subjects.map((n) => `<label class="sch-ck"><input type="checkbox" data-sch-sub="${esc(p.id)}" value="${esc(n)}" ${!subs || subs.includes(n) ? "checked" : ""}> ${esc(n)}</label>`).join("");
      return `<div class="sch-card">
        <div class="sch-row"><input class="in" id="sch-n-${esc(p.id)}" value="${esc(p.name)}" style="flex:1"><label class="sch-mu"><input type="checkbox" id="sch-on-${esc(p.id)}" ${p.on !== false ? "checked" : ""}> เปิดใช้</label></div>
        <div class="sch-row"><span class="sch-lb">ตำแหน่ง</span><span class="sch-tag">${p.set ? `X ${p.x} · Y ${p.y} · Z ${p.z}` : "ยังไม่ได้ตั้ง"}</span><button class="btn sm" data-sch="here" data-id="${esc(p.id)}">📍 ใช้จุดที่ฉันยืน</button></div>
        <div class="sch-row"><span class="sch-lb">แบบ</span><select id="sch-k-${esc(p.id)}">${opt("desk", p.kind, "โต๊ะกด F (ไม่มีคน)")}${opt("npc", p.kind, "มี NPC ยืนอยู่")}</select>
          <select id="sch-npc-${esc(p.id)}">${X.npcs.map(([id, l]) => opt(id, p.npc, l)).join("")}</select></div>
        <div class="sch-row"><span class="sch-lb">ระยะกด F</span><input class="in" type="number" min="1" max="10" step="0.5" id="sch-r-${esc(p.id)}" value="${esc(p.radiusM)}" style="width:80px"> เมตร
          <label class="sch-mu" style="margin-left:10px"><input type="checkbox" id="sch-pr-${esc(p.id)}" ${p.promote ? "checked" : ""}> เลื่อนชั้นที่จุดนี้ได้</label></div>
        <div class="sch-lb">ลงวิชาไหนได้ที่จุดนี้ (ติ๊กหมด = ทุกวิชาในหลักสูตร)</div><div class="sch-subs">${checks}</div>
        <div class="sch-row" style="justify-content:flex-end"><button class="btn d sm" data-sch="delPt" data-id="${esc(p.id)}" data-name="${esc(p.name)}">🗑 ลบ</button><button class="btn p" data-sch="savePt" data-id="${esc(p.id)}">💾 บันทึก</button></div></div>`;
    }).join("") || `<div class="sch-card sch-mu">ยังไม่มีจุดลงทะเบียน ไปยืนตรงที่อยากวางในเกม แล้วกดปุ่มด้านล่าง</div>`;
    return `${cards}<div class="sch-card"><div class="sch-row"><input class="in" id="sch-newpt" placeholder="ชื่อจุด เช่น โต๊ะลงทะเบียน ห้องโถงใหญ่" style="flex:1"><button class="btn p" data-sch="addPt">＋ เพิ่มจุดตรงที่ฉันยืน</button></div>
      <div class="sch-mu">ผู้เล่นเดินไปที่จุด เห็นป้าย "F ลงทะเบียนเรียน" แล้วกด F · ทำได้หลายจุด เช่น จุดใหญ่ลงได้ทุกวิชา จุดหน้าห้องเรียนลงได้วิชาเดียว</div></div>`;
  }
  function curTab() {
    const list = X.curriculum[yr] || [];
    const ys = Array.from({ length: X.maxYear }, (_, i) => i + 1).map((y) => `<button class="sch-yb ${y === yr ? "on" : ""}" data-sch="yr" data-v="${y}">${yl(y)} <b>${(X.curriculum[y] || []).length}</b></button>`).join("");
    const checks = X.subjects.map((n) => `<label class="sch-ck"><input type="checkbox" data-sch-cur="1" value="${esc(n)}" ${list.includes(n) ? "checked" : ""}> ${esc(n)}</label>`).join("");
    const rows = X.subjects.map((n) => `<tr><td>${esc(n)}</td><td>${Object.keys(X.curriculum).filter((y) => (X.curriculum[y] || []).includes(n)).map(yl).join(", ") || `<span class="sch-mu">ยังไม่อยู่ในปีไหน</span>`}</td>
      <td class="sch-acts"><button class="btn sm" data-sch="ren" data-v="${esc(n)}">✏️ เปลี่ยนชื่อ</button><button class="btn sm d" data-sch="delSub" data-v="${esc(n)}">ลบ</button></td></tr>`).join("");
    return `<div class="sch-card"><div class="sch-h">เลือกชั้นปี แล้วติ๊กวิชาที่ปีนั้นลงได้</div><div class="sch-years">${ys}</div>
        <div class="sch-subs">${checks}</div>
        <div class="sch-row" style="justify-content:flex-end"><button class="btn p" data-sch="saveCur">💾 บันทึกหลักสูตร ${yl(yr)}</button></div>
        <div class="sch-mu">ผู้เล่นเห็นเฉพาะวิชาของชั้นปีตัวเอง · ลงกี่วิชาก็ได้ ไม่เสียเงิน · ลงแล้วถอนเองไม่ได้</div></div>
      <div class="sch-card"><div class="sch-h">รายวิชาทั้งหมด ${X.subjects.length} วิชา</div>
        <table class="sch-t"><tr><th>วิชา</th><th>อยู่ในปี</th><th></th></tr>${rows}</table>
        <div class="sch-row"><input class="in" id="sch-newsub" placeholder="ชื่อวิชาใหม่" style="flex:1"><button class="btn" data-sch="addSub">＋ เพิ่มวิชา</button></div>
        <div class="sch-mu">ชื่อวิชาใช้เชื่อมกับสมุดเวทมนตร์ (ตราประทับ) เปลี่ยนชื่อแล้วคนที่ลงไว้เปลี่ยนตาม</div></div>`;
  }
  function timeTab() {
    const rows = X.rounds.map((r) => `<tr><td>${esc(r.name)}${r.active ? ` <span class="sch-tag sch-ok">เปิดอยู่</span>` : ""}</td><td>${esc(r.start.replace("T", " "))}</td><td>${esc(r.end.replace("T", " "))}</td>
      <td>${r.years && r.years.length ? r.years.map(yl).join(", ") : "ทุกปี"}</td><td><button class="btn sm d" data-sch="delRound" data-id="${esc(r.id)}" data-name="${esc(r.name)}">ลบ</button></td></tr>`).join("")
      || `<tr><td colspan="5" class="sch-mu">ยังไม่มีรอบ</td></tr>`;
    const yc = Array.from({ length: X.maxYear }, (_, i) => i + 1).map((y) => `<label class="sch-ck"><input type="checkbox" data-sch-ry="1" value="${y}"> ${yl(y)}</label>`).join("");
    return `<div class="sch-card"><div class="sch-h">เปิดลงทะเบียนตอนนี้</div>
        <div class="sch-row">${SX.sw(X.open, `data-sch="open"`)}<span>${X.open ? "เปิดอยู่ ทุกปีลงได้" : "ปิดอยู่"}${!X.open && X.openNow ? " (แต่มีรอบที่ตั้งเวลาเปิดอยู่)" : ""}</span></div>
        <div class="sch-mu">เปิดแล้วขึ้นข้อความในแชทบอกทุกคน · ปิดแล้วผู้เล่นเห็นว่า "ยังไม่เปิดลงทะเบียน" พร้อมวันเปิดรอบถัดไป</div></div>
      <div class="sch-card"><div class="sch-h">รอบเปิดลงล่วงหน้า (เวลาของเครื่องเซิร์ฟ)</div>
        <table class="sch-t"><tr><th>รอบ</th><th>เปิด</th><th>ปิด</th><th>ปี</th><th></th></tr>${rows}</table>
        <div class="sch-row"><input class="in" id="sch-rn" placeholder="ชื่อรอบ เช่น ภาคเรียนที่ 1" style="flex:1"></div>
        <div class="sch-row"><span class="sch-lb">เปิด</span><input class="in" type="datetime-local" id="sch-rs"><span class="sch-lb">ปิด</span><input class="in" type="datetime-local" id="sch-re"></div>
        <div class="sch-lb">ใช้กับปี (ไม่ติ๊ก = ทุกปี)</div><div class="sch-subs">${yc}</div>
        <div class="sch-row" style="justify-content:flex-end"><button class="btn p" data-sch="addRound">＋ เพิ่มรอบ</button></div>
        <div class="sch-mu">ถึงเวลาเปิด ระบบเปิดให้เอง และขึ้นข้อความในแชทบอกทุกคน</div></div>`;
  }
  function upTab() {
    const P = X.promote;
    const rows = X.pending.map((r) => `<tr><td>${esc(r.name)}${SX.sub ? SX.sub(r.sub) : ""}</td><td>${esc(r.house || "-")}</td><td>${yl(r.from)} → ${yl(r.to)}</td>
      <td class="sch-acts"><button class="btn sm on" data-sch="ok" data-key="${esc(r.key)}" data-v="1">อนุมัติ</button><button class="btn sm d" data-sch="ok" data-key="${esc(r.key)}" data-v="0">ไม่อนุมัติ</button></td></tr>`).join("")
      || `<tr><td colspan="4" class="sch-mu">ไม่มีคำขอรออยู่</td></tr>`;
    return `<div class="sch-card"><div class="sch-h">เงื่อนไขเลื่อนชั้น (ผู้เล่นกดเลื่อนชั้นเองที่จุดลงทะเบียน)</div>
        <label class="sch-ln"><input type="checkbox" id="sch-pa" ${P.needAll ? "checked" : ""}> ต้องได้ตราครบทุกบท ทุกวิชาที่ลงไว้ในปีนั้น (ดูจากสมุดเวทมนตร์)</label>
        <label class="sch-ln">ต้องลงอย่างน้อย <input class="in" type="number" min="0" max="20" id="sch-pm" value="${esc(P.minSubjects)}" style="width:70px"> วิชาในปีนั้น</label>
        <label class="sch-ln"><input type="checkbox" id="sch-pp" ${P.needApprove ? "checked" : ""}> ต้องให้แอดมินกดอนุมัติก่อน</label>
        <label class="sch-ln"><input type="checkbox" id="sch-po" ${P.onlyOpen ? "checked" : ""}> เลื่อนได้เฉพาะช่วงเปิดลงทะเบียน</label>
        <div class="sch-row" style="justify-content:flex-end"><button class="btn p" data-sch="savePr">💾 บันทึก</button></div>
        <div class="sch-mu">เลื่อนชั้นแล้วชั้นปีบนบัตรนักเรียนเปลี่ยนให้เอง · ปี 7 เลื่อนแล้วเป็น "จบแล้ว"${X.links.book ? "" : ` · <b style="color:var(--te3b93c, #e3b93c)">ยังไม่เจอสมุดเวทมนตร์ (Portkey_Book) ระหว่างนี้ทุกคำขอต้องรอแอดมินอนุมัติ</b>`}${X.links.studenid ? "" : ` · <b style="color:var(--te3b93c, #e3b93c)">ไม่เจอบัตรนักเรียน (Portkey_studenid 1.4.0+)</b>`}</div></div>
      <div class="sch-card"><div class="sch-h">รออนุมัติ ${X.pending.length} คน</div><table class="sch-t"><tr><th>นักเรียน</th><th>บ้าน</th><th>จาก → ไป</th><th></th></tr>${rows}</table></div>`;
  }
  function whoTab() {
    const s = q.trim().toLowerCase();
    const list = X.students.filter((x) => !s || `${x.name} ${x.sub || ""}`.toLowerCase().includes(s) || String(x.sid) === s).slice(0, 150);
    const rows = list.map((x) => {
      const mine = (x.enrolled[x.year] || []);
      return `<tr><td>${esc(x.name)}${x.online ? ` <span class="sch-on">●</span>` : ""}${SX.sub ? SX.sub(x.sub) : ""}</td><td>${yl(x.year)}</td>
        <td>${mine.map((n) => `<span class="sch-tag">${esc(n)} <button class="sch-x" data-sch="unen" data-key="${esc(x.key)}" data-y="${x.year}" data-v="${esc(n)}" data-name="${esc(x.name)}" title="เอาออก (กรณีลงผิด)">✕</button></span>`).join(" ") || `<span class="sch-mu">-</span>`}</td>
        <td>${esc(x.wand || "-")}</td></tr>`;
    }).join("") || `<tr><td colspan="4" class="sch-mu">ไม่พบ</td></tr>`;
    return `<div class="sch-card"><div class="sch-row"><input id="sch-q" class="in" placeholder="🔍 ค้นชื่อหรือ ID" value="${esc(q)}" style="flex:1" autocomplete="off"></div>
      <table class="sch-t"><tr><th>นักเรียน</th><th>ปี</th><th>วิชาที่ลงในปีนี้</th><th>ไม้กายสิทธิ์</th></tr>${rows}</table>
      <div class="sch-mu">ข้อมูลผูกกับตัวละคร ออกเกมเข้าใหม่ยังอยู่ · ✕ = แอดมินเอาวิชาออกกรณีลงผิด (ผู้เล่นถอนเองไม่ได้)</div></div>`;
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const body = tab === "cur" ? curTab() : tab === "time" ? timeTab() : tab === "up" ? upTab() : tab === "who" ? whoTab() : ptsTab();
    return `<div class="sch">${tabs()}${body}</div>`;
  }

  function click(e) {
    const el = e.target.closest("[data-sch]");
    if (!el || el.disabled) return false;
    const d = el.dataset, a = d.sch;
    if (a === "tab") { tab = d.v; SX.renderAll(); return true; }
    if (a === "yr") { yr = Number(d.v); SX.renderAll(); return true; }
    if (a === "addPt") { act("addPoint", { name: ($("sch-newpt") || {}).value || "" }); return true; }
    if (a === "here") { act("pointHere", { id: d.id }); return true; }
    if (a === "savePt") {
      const id = d.id;
      const boxes = [...document.querySelectorAll(`[data-sch-sub="${CSS.escape(id)}"]`)];
      const on = boxes.filter((b) => b.checked).map((b) => b.value);
      act("savePoint", { id, name: $(`sch-n-${id}`).value, on: $(`sch-on-${id}`).checked, kind: $(`sch-k-${id}`).value, npc: $(`sch-npc-${id}`).value,
        radiusM: Number($(`sch-r-${id}`).value), promote: $(`sch-pr-${id}`).checked, subjects: on.length === boxes.length ? "all" : on });
      return true;
    }
    if (a === "delPt") { SX.askText("ลบจุดลงทะเบียน", `ลบ "${d.name}"?`, null, () => act("delPoint", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "saveCur") { act("setCurriculum", { year: yr, subjects: [...document.querySelectorAll("[data-sch-cur]")].filter((b) => b.checked).map((b) => b.value) }); return true; }
    if (a === "addSub") { act("addSubject", { name: ($("sch-newsub") || {}).value || "" }); return true; }
    if (a === "ren") { SX.askText("เปลี่ยนชื่อวิชา", `ชื่อใหม่ของ ${d.v}`, "ชื่อใหม่", (to) => act("renameSubject", { from: d.v, to }), { value: d.v, ok: "เปลี่ยน" }); return true; }
    if (a === "delSub") { SX.askText("ลบวิชา", `เอาวิชา ${d.v} ออกจากหลักสูตร? (คนที่ลงไว้แล้วยังอยู่)`, null, () => act("delSubject", { name: d.v }), { ok: "ลบ", danger: true }); return true; }
    if (a === "open") { act("setOpen", { on: !X.open }); return true; }
    if (a === "addRound") {
      act("addRound", { name: $("sch-rn").value, start: $("sch-rs").value, end: $("sch-re").value, years: [...document.querySelectorAll("[data-sch-ry]")].filter((b) => b.checked).map((b) => Number(b.value)) });
      return true;
    }
    if (a === "delRound") { SX.askText("ลบรอบ", `ลบรอบ "${d.name}"?`, null, () => act("delRound", { id: d.id }), { ok: "ลบ", danger: true }); return true; }
    if (a === "savePr") { act("savePromote", { needAll: $("sch-pa").checked, minSubjects: Number($("sch-pm").value), needApprove: $("sch-pp").checked, onlyOpen: $("sch-po").checked }); return true; }
    if (a === "ok") { act("approve", { key: d.key, ok: d.v === "1" }); return true; }
    if (a === "unen") { SX.askText("เอาวิชาออก", `เอาวิชา ${d.v} ออกจาก ${d.name}? (ใช้กรณีลงผิดเท่านั้น)`, null, () => act("unenroll", { key: d.key, year: Number(d.y), subject: d.v }), { ok: "เอาออก", danger: true }); return true; }
    return false;
  }
  function input(e) {
    const t = e.target;
    if (t && t.id === "sch-q") {
      const cp = t.selectionStart; q = t.value; SX.renderAll();
      const el = $("sch-q"); if (el) { try { el.focus(); el.setSelectionRange(cp, cp); } catch { /* ไม่เป็นไร */ } }
      return true;
    }
    return false;
  }
  SX.registerPage(ID, { render, click, input, data(d) { X = d; return true; } });
})();
