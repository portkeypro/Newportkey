// =====================================================================
// Portkey_Chess v1.5.0: หน้า "หมากรุกพ่อมด" ในเมนู Home (sixski-admin)
//   โต๊ะ (เพิ่ม จัดให้ตรง ลองนั่ง) · ตั้งค่า (เดิมพัน บอท) · เสียง · ประวัติ
// แสดงผลและส่งปุ่มอย่างเดียว สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "chess", SX = window.SX; if (!SX) return;
  const { esc } = SX, $ = (id) => document.getElementById(id), act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "tables", cm = 1, part = "board", mom = "move";
  const num = (v) => (Number(v) || 0).toLocaleString("en-US");
  const at = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, "0"); return `${d.getDate()}/${d.getMonth() + 1} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const b = (a, l, cls = "sm", more = "") => `<button class="btn ${cls}" data-ch="${a}" ${more}>${l}</button>`;
  const PHASE = { idle: "ว่าง", open: "รอคู่แข่ง", play: "กำลังเล่น", over: "เพิ่งจบ", edit: "กำลังจัด" };
  const WHY = { mate: "รุกฆาต", resign: "ยอมแพ้", left: "ลุกจากโต๊ะ", time: "หมดเวลา", timebare: "หมดเวลา เสมอ", stalemate: "อับ", material: "หมากไม่พอ", repeat: "ซ้ำ 3 ครั้ง", fifty: "ครบ 50 ตา", agree: "ตกลงเสมอ", drop: "หลุดหรือแอดมินหยุด คืนเงิน", restart: "เซิร์ฟปิดกลางเกม คืนเงิน" };

  const pad = (kind) => `<div class="ch-pad">${[["", ""], ["f", "ไปหน้า"], ["u", "▲ สูงขึ้น"], ["l", "◀ ซ้าย"], ["", ""], ["r", "ขวา ▶"], ["", ""], ["b", "ถอยหลัง"], ["d", "▼ ต่ำลง"]].map(([k, l]) => (k ? b(kind, l, "sm", `data-dir="${k}"`) : "<span></span>")).join("")}</div>
    <div class="ch-mu" style="text-align:center">ทิศตามที่เห็นบนจอ</div>
    <div class="ch-row ch-mid"><span class="ch-mu">เลื่อนทีละ</span>${[0.5, 1, 5, 20].map((n) => b("cm", `${n} ซม.`, n === cm ? "sm p" : "sm", `data-v="${n}"`)).join("")}</div>`;
  const tune = (k, label, step, unit = "") => `<div class="ch-row"><span class="ch-lb">${label}</span>${b("tune", "−", "sm", `data-k="${k}" data-by="${-step}"`)}<b class="ch-v">${X.set[k]}${unit}</b>${b("tune", "+", "sm", `data-k="${k}" data-by="${step}"`)}</div>`;
  const kt = (k, label, step, unit = "") => `<div class="ch-row"><span class="ch-lb">${label}</span>${b("kitTune", "−", "sm", `data-k="${k}" data-by="${-step}"`)}<b class="ch-v">${X.set[k]}${unit}</b>${b("kitTune", "+", "sm", `data-k="${k}" data-by="${step}"`)}</div>`;
  function editCard() {
    const e = X.edit, tabs = [["board", "กระดาน"], ["seat", "เก้าอี้"], ["size", "ขนาดหมาก"]];
    const body = part === "board" ? `<div class="ch-mu">${e.native ? `เจอกระดานเดิม ซ่อนไว้ ${e.native} ชิ้น จบเกมแล้วคืนให้` : "โต๊ะเปล่า กระดานขึ้นตอนมีคนเปิดโต๊ะ"}</div>${pad("nudge")}
        <div class="ch-row ch-mid"><span class="ch-mu">หมุน</span>${b("align", "หันตรงเก้าอี้", "sm")}</div>
        <div class="ch-turn">${[-45, -15, -5, -1, 45, 15, 5, 1].map((n) => b("turn", `${n > 0 ? "+" : ""}${n}°`, "sm", `data-v="${n}"`)).join("")}</div>
        <div class="ch-row ch-mid"><span class="ch-mu">ขนาดทั้งชุด ${e.scale}</span>${b("scale", "−", "sm", `data-v="-0.05"`)}${b("scale", "+", "sm", `data-v="0.05"`)}</div>`
      : part === "seat" ? `<div class="ch-mu">เจอเก้าอี้ ${e.chairs} ตัว ใช้คู่ที่ ${e.pairAt} จาก ${e.pairs} (${e.face ? "ตรงข้ามกัน" : "ไม่ได้ตรงข้ามกัน"})</div>
        <div class="ch-row ch-mid">${b("pair", "สลับไปคู่ถัดไป", "sm", e.pairs < 2 ? "disabled" : "")}${b("trySit", "ลองนั่งตัวที่ 1", e.trying === 0 ? "sm p" : "sm", `data-v="0"`)}${b("trySit", "ลองนั่งตัวที่ 2", e.trying === 1 ? "sm p" : "sm", `data-v="1"`)}</div>
        ${e.trying === null ? `<div class="ch-mu">กดลองนั่งก่อน แล้วค่อยเลื่อนให้พอดีเก้าอี้</div>` : `${pad("seat")}<div class="ch-row ch-mid"><span class="ch-mu">หัน</span>${[-15, -5, 5, 15].map((n) => b("seatTurn", `${n > 0 ? "+" : ""}${n}°`, "sm", `data-v="${n}"`)).join("")}${b("tryStop", "ลุก")}</div>
        <div class="ch-row ch-mid"><span class="ch-mu">ท่านั่งตัวที่ ${e.trying + 1}</span><select id="ch-seatpose" data-live="ch-seatpose"><option value="">ท่าปกติ (${esc((X.poses.find(([k]) => k === X.set.pose) || ["", ""])[1])})</option>${X.poses.map(([k, n]) => `<option value="${esc(k)}" ${k === e.pose ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>`}`
        + `<div class="ch-row ch-mid">${b("tryBot", e.bot ? "เอาบอทออก" : "ลองวางบอทที่เก้าอี้อีกตัว", e.bot ? "sm p" : "sm")}</div>${e.bot ? tune("botZ", "ความสูงบอท", 1, " ซม.") : ""}`
      : `<div class="ch-mu">ค่าชุดนี้ใช้กับทุกโต๊ะ ปรับครั้งเดียว · กดดูมุมกล้องแล้วเทียบเส้นเหลืองกับช่องบนกระดาน ช่องแดง (a1) ต้องทับช่องสีเข้ม</div>
        ${tune("cell", "ช่องกว้าง (ซ้ายขวา)", 0.05, " ซม.")}${tune("cellY", "ช่องลึก (บนล่าง)", 0.05, " ซม.")}
        <div class="ch-row"><span class="ch-lb">เลื่อนลายกระดาน</span>${[["l", "◀"], ["r", "▶"], ["f", "▲"], ["b", "▼"]].map(([k, l]) => b("board", l, "sm", `data-dir="${k}"`)).join("")}<span class="ch-mu">ทีละ 0.1 ซม.</span></div>${tune("top", "ความสูงหมาก", 0.25, " ซม.")}${tune("pieceScale", "ขนาดตัวหมาก", 0.05)}${tune("boardTurn", "หมุนลายกระดาน", 90, "°")}${tune("pieceTurn", "หมุนตัวหมาก", 90, "°")}${tune("camDist", "กล้องใกล้ไกล", 0.1)}${tune("camPitch", "กล้องก้ม", 2, "°")}`;
    return `<div class="ch-card"><div class="ch-row"><div class="ch-h" style="flex:1">จัด${esc(e.name)}</div>${b("peek", "ดูมุมกล้อง", e.peek ? "sm p" : "sm")}</div>
      ${e.peek ? "" : `<div class="ch-mu">คลิกขวาค้างแล้วลาก = หมุนกล้อง</div>`}
      <div class="tabs">${tabs.map(([k, l]) => `<button class="${part === k ? "on" : ""}" data-ch="part" data-v="${k}">${l}</button>`).join("")}</div>${body}
      ${part === "size" ? `<div class="ch-mu">ย้อนค่าในแท็บนี้ โต๊ะอื่นเปลี่ยนตามด้วย</div>` : ""}
      <div class="ch-row">${b("undo", `ย้อน 1 ขั้น${e.undo ? ` (${e.undo})` : ""}`, "sm", e.undo ? "" : "disabled")}${b("reset", "กลับไปตอนเริ่ม", "sm", e.moved ? "" : "disabled")}<span style="flex:1"></span>${b("done", "บันทึก", "p")}</div></div>`;
  }
  const kitOnOff = () => b("kitOn", X.set.kitOn ? "เปิดอยู่ กดเพื่อปิด" : "ปิดอยู่ กดเพื่อเปิด", X.set.kitOn ? "sm p" : "sm");
  function kitTab() {
    const k = X.kit, sel = (id, label) => `<div class="ch-row"><span class="ch-lb">${label}</span><select id="ch-${id}">${X.floorPoses.map(([i, n]) => `<option value="${esc(i)}" ${i === X.set[id] ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>`;
    const cam = `${kt("camPitchF", "กล้องก้ม", 2, "°")}${kt("camDistF", "กล้องใกล้ไกล", 0.1)}${kt("floorZ", "ความสูงคนนั่ง", 1, " ซม.")}${kt("botFloorZ", "ความสูงบอท", 1, " ซม.")}${kt("turnF", "ตัวเฉียง", 5, "°")}${kt("seatF", "ห่างกระดาน", 2, " ซม.")}${sel("floorPose", "ท่าเริ่มต้น")}${sel("botPose", "ท่าบอท")}<div class="ch-mu">ผู้เล่นเปลี่ยนท่าเองได้ตอนเล่น · ถ้าเท้ายังใกล้กระดาน ตัวจะถอยออกเอง</div><div class="ch-mu">ลอย = กดลบ จม = กดบวก · ปรับครั้งเดียวใช้กับทุกคน</div>`;
    if (k.trying) return `<div class="ch-card"><div class="ch-row"><div class="ch-h" style="flex:1">ลองกางบนพื้น</div>${b("kitPeek", "ดูมุมกล้อง", k.peek ? "sm p" : "sm")}</div>${cam}<div class="ch-row" style="justify-content:flex-end">${b("kitTry", "เสร็จแล้ว เก็บกระดาน", "p")}</div></div>`;
    return `<div class="ch-card"><div class="ch-h">ชุดหมากรุกพกพา</div><div class="ch-mu">${k.bag ? "ไอเท็มอยู่ในคลังแล้ว เอาไปวางขายได้ที่หน้าร้านค้า" : "ยังต่อกับระบบกระเป๋าไม่ได้"} · ใช้แล้วไม่หาย กางเล่นตรงที่ยืน</div>
      <div class="ch-row"><span class="ch-lb">ให้ใช้ชุดพกพา</span>${kitOnOff()}</div><div class="ch-row">${b("kitGive", "ใส่กระเป๋าฉัน", "sm")}</div><div class="ch-mu">เขตห้ามเล่นใช้ร่วมกับไพ่ ตั้งที่ Home › ไพ่ไฟตำนาน › เขตห้ามเล่น</div></div>
      <div class="ch-card"><div class="ch-h">มุมกล้องและท่านั่งพื้น</div><div class="ch-row">${b("kitTry", "ลองกางตรงหน้าฉัน", "p")}</div>${cam}</div>`;
  }
  function tablesTab() {
    const rows = X.tables.map((t) => `<div class="ch-card"><div class="ch-row"><b style="flex:1">${esc(t.name)}</b><span class="ch-tag">${t.floor ? "บนพื้น" : t.native ? "มีกระดานเดิม" : "โต๊ะเปล่า"}</span><span class="ch-tag">${PHASE[t.phase] || ""}</span><span class="ch-tag">${t.away === null ? "อยู่คนละที่กับคุณ" : `ห่าง ${t.away} ม.`}</span></div>
      ${t.names.length ? `<div class="ch-mu">${t.names.map(esc).join(" กับ ")}${t.bet ? ` · เดิมพันคนละ ${num(t.bet)} ${esc(X.coin)}` : ""}</div>` : ""}
      <div class="ch-row" style="justify-content:flex-end">${t.names.length ? b("stop", "หยุดเกม คืนเงิน", "sm d", `data-id="${esc(t.id)}" data-name="${esc(t.name)}"`) : ""}${t.floor ? "" : b("del", "ลบ", "sm d", `data-id="${esc(t.id)}" data-name="${esc(t.name)}"`) + b("rename", "เปลี่ยนชื่อ", "sm", `data-id="${esc(t.id)}" data-name="${esc(t.name)}"`)}${b("goto", "วาร์ปไป", "sm", `data-id="${esc(t.id)}"`)}${t.floor ? "" : b("edit", "จัดโต๊ะ", "sm", `data-id="${esc(t.id)}"`)}</div></div>`).join("");
    return `<div class="ch-card"><div class="ch-h">เพิ่มโต๊ะ</div><div class="ch-mu">ยืนชิดโต๊ะ หันหน้าเข้าโต๊ะ แล้วกดเพิ่ม · ใช้ได้ทั้งโต๊ะที่มีกระดานอยู่แล้วและโต๊ะเปล่า ต้องมีเก้าอี้อย่างน้อย 2 ตัว</div>
      <div class="ch-row">${b("add", "เพิ่มโต๊ะนี้", "p")}</div></div>${rows || `<div class="empty">ยังไม่มีโต๊ะ</div>`}`;
  }
  const field = (k, label, unit) => `<div class="ch-row"><span class="ch-lb">${label}</span><input class="in" type="number" id="ch-${k}" data-keep="no" value="${X.set[k]}" style="width:100px"> ${unit} ${b("set", "ตั้ง", "sm", `data-k="${k}"`)}</div>`;
  const setTab = () => `<div class="ch-card"><div class="ch-h">เดิมพัน</div><div class="ch-row"><span class="ch-lb">เล่นแบบเดิมพัน</span>${b("betOn", X.set.betOn ? "เปิดอยู่ กดเพื่อปิด" : "ปิดอยู่ กดเพื่อเปิด", X.set.betOn ? "sm p" : "sm")}</div>${field("betMax", "วางได้สูงสุด", `${esc(X.coin)}ต่อคน`)}
      <div class="ch-mu">หลุดกลางเกมเดิมพันครบ 2 ครั้งในวันเดียว วันนั้นเดิมพันไม่ได้</div></div>
    <div class="ch-card"><div class="ch-h">เล่นกับบอท</div><div class="ch-row"><span class="ch-lb">ให้เล่นกับบอท</span>${b("botOn", X.set.botOn ? "เปิดอยู่ กดเพื่อปิด" : "ปิดอยู่ กดเพื่อเปิด", X.set.botOn ? "sm p" : "sm")}</div><div class="ch-row"><span class="ch-lb">ตัวละครบอท</span><select id="ch-bot">${X.bodies.map(([k, n]) => `<option value="${esc(k)}" ${k === X.set.bot ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div><div class="ch-mu">ไม่มีเงิน ไม่นับสถิติและอันดับ · ปรับความสูงบอทที่ จัดโต๊ะ › เก้าอี้</div></div>
    <div class="ch-card"><div class="ch-h">ที่โต๊ะ</div>${field("near", "เห็นเพชรในระยะ", "ซม.")}<div class="ch-row"><span class="ch-lb">ท่านั่งปกติ</span><select id="ch-pose">${X.poses.map(([k, n]) => `<option value="${esc(k)}" ${k === X.set.pose ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div></div>`;
  function sndTab() {
    const cur = X.set.snd[mom], name = (id) => (X.sounds.find(([k]) => k === id) || ["", "ปิด"])[1], list = X.sounds.slice().sort((x, y) => (y[2] === mom) - (x[2] === mom));
    return `<div class="ch-card"><div class="ch-h">เลือกจังหวะ</div><div class="ch-row">${X.moments.map(([k, n]) => b("mom", `${n}: ${esc(name(X.set.snd[k]))}`, k === mom ? "sm p" : "sm", `data-v="${k}"`)).join("")}</div></div>
      <div class="ch-card"><div class="ch-row"><span style="flex:1">ปิดเสียงจังหวะนี้</span>${b("sound", cur === "" ? "ปิดอยู่" : "ปิด", cur === "" ? "sm p" : "sm", `data-v=""`)}</div>
      ${list.map(([k, n, m]) => `<div class="ch-row"><span style="flex:1">${esc(n)}${m === mom ? ` <span class="ch-tag">แนะนำ</span>` : ""}</span>${b("listen", "ฟัง", "sm", `data-v="${k}"`)}${b("sound", k === cur ? "ใช้อยู่" : "ใช้เสียงนี้", k === cur ? "sm p" : "sm", `data-v="${k}"`)}</div>`).join("")}
      <div class="ch-mu">กดฟังได้ยินคนเดียว · ตอนเล่นจริงคนรอบโต๊ะได้ยินด้วย ยกเว้นเสียงถึงตาเรา</div></div>`;
  }
  const logTab = () => `<div class="ch-card">${X.log.length ? `<table class="ch-t"><tr><th>เวลา</th><th>คู่</th><th>ผล</th><th>เงิน</th></tr>${X.log.map((l) => `<tr><td>${at(l.t)}</td><td>${(l.names || []).map(esc).join(" กับ ")}</td><td>${l.win ? `<b>${esc(l.win)}</b> ชนะ` : "ไม่มีผู้ชนะ"}<div class="ch-mu">${esc(WHY[l.why] || l.why)}</div></td><td>${l.bet ? `คนละ ${num(l.bet)}` : "เล่นเฉยๆ"}</td></tr>`).join("")}</table>` : `<div class="ch-mu">ยังไม่มีเกมที่จบ</div>`}</div>`;
  function render() {
    document.body.classList.toggle("ch-dock", !!(X && (X.edit || X.kit.trying)));
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    if (X.edit) return editCard();
    if (X.kit.trying) return kitTab();
    return `<div class="tabs">${[["tables", `โต๊ะ (${X.tables.length})`], ["kit", "ชุดพกพา"], ["set", "ตั้งค่า"], ["snd", "เสียง"], ["log", "ประวัติ"]].map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-ch="tab" data-v="${k}">${l}</button>`).join("")}</div>${tab === "kit" ? kitTab() : tab === "set" ? setTab() : tab === "snd" ? sndTab() : tab === "log" ? logTab() : tablesTab()}`;
  }
  function click(e) {
    const el = e.target.closest("[data-ch]"); if (!el || el.disabled) return !!el;
    const d = el.dataset, a = d.ch;
    if (a === "tab") { tab = d.v; SX.renderAll(); } else if (a === "part") { part = d.v; SX.renderAll(); } else if (a === "mom") { mom = d.v; SX.renderAll(); } else if (a === "listen") act("listen", { v: d.v }); else if (a === "sound") act("sound", { k: mom, v: d.v }); else if (a === "board") act("board", { dir: d.dir, cm: 0.1 }); else if (a === "cm") { cm = Number(d.v); SX.renderAll(); }
    else if (a === "nudge" || a === "seat") act(a, { dir: d.dir, cm });
    else if (a === "turn") act("turn", { deg: Number(d.v) });
    else if (a === "seatTurn") act("seat", { deg: Number(d.v) });
    else if (a === "scale") act("scale", { by: Number(d.v) });
    else if (a === "trySit") act("trySit", { side: Number(d.v) });
    else if (a === "kitTune") act("kitTune", { k: d.k, by: Number(d.by) });
    else if (a === "tune") act("tune", { k: d.k, by: Number(d.by) });
    else if (a === "set") act("set", { k: d.k, v: $(`ch-${d.k}`).value });
    else if (a === "betOn" || a === "botOn" || a === "kitOn") act("set", { k: a, v: !X.set[a] });
    else if (a === "rename") SX.askText("เปลี่ยนชื่อโต๊ะ", "ชื่อนี้เห็นเฉพาะแอดมิน", "ชื่อโต๊ะ", (v) => act("rename", { id: d.id, name: v }), { ok: "บันทึก", value: d.name });
    else if (a === "del") SX.askText("ลบโต๊ะ", `ลบ${d.name}? ถ้ามีคนเล่นอยู่ เกมจะหยุดและคืนเงิน (โต๊ะจริงในฉากไม่หาย)`, null, () => act("del", { id: d.id }), { ok: "ลบ", danger: true });
    else if (a === "stop") SX.askText("หยุดเกม", `หยุดเกมที่${d.name}? ไม่นับผล และคืนเงินให้ทั้งคู่`, null, () => act("stop", { id: d.id }), { ok: "หยุดเกม", danger: true });
    else act(a, { id: d.id });
    return true;
  }
  function change(e) { if (e.target.id === "ch-seatpose") { act("pose", { v: e.target.value }); return true; } if (e.target.id === "ch-bot") { act("set", { k: "bot", v: e.target.value }); return true; } if (["ch-floorPose", "ch-botPose"].includes(e.target.id)) { act("set", { k: e.target.id.slice(3), v: e.target.value }); return true; } if (e.target.id !== "ch-pose") return false; act("set", { k: "pose", v: e.target.value }); return true; }
  // จัดโต๊ะอยู่: คลิกขวาค้าง = ปล่อยเมาส์ให้เกมหมุนกล้อง (ปล่อยแล้วเมนูรับเมาส์คืน · sixski-admin 1.26.0 ขึ้นไป)
  addEventListener("mousedown", (e) => { if (e.button === 2 && SX.S.page === ID && X && ((X.edit && !X.edit.peek) || (X.kit.trying && !X.kit.peek))) { e.preventDefault(); SX.emit("look", { on: true }); } });
  // ไปหน้าอื่นทั้งที่ยังจัดโต๊ะอยู่ = เมนูกลับขนาดเดิม
  setInterval(() => { if (SX.S.page !== ID) document.body.classList.remove("ch-dock"); }, 300);
  SX.registerPage(ID, { render, click, change, data(d) { X = d; return true; } });
})();
