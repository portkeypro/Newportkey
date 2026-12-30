// =====================================================================
// Portkey_Snap v1.2.0: หน้า "ไพ่ไฟตำนาน" ในเมนู Home (sixski-admin)
//   วงที่เล่นอยู่ · ตั้งค่า · เขตห้ามเล่น · ประวัติ
// แสดงผลและส่งปุ่มอย่างเดียว สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง
// =====================================================================
(() => {
  const ID = "snap", SX = window.SX; if (!SX) return;
  const { esc } = SX, $ = (id) => document.getElementById(id), act = (t, d) => SX.act(ID, t, d);
  let X = null, tab = "now";
  const num = (v) => (Number(v) || 0).toLocaleString("en-US");
  const at = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, "0"); return `${d.getDate()}/${d.getMonth() + 1} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const b = (a, l, cls = "sm", more = "") => `<button class="btn ${cls}" data-sn="${a}" ${more}>${l}</button>`;
  const WHY = { last: "เหลือคนสุดท้าย", time: "ครบเวลา", left: "คนอื่นออกหมด", stop: "หยุดกลางเกม คืนเงิน", restart: "เซิร์ฟปิดกลางเกม คืนเงิน" };
  const nowTab = () => `<div class="sn-card"><div class="sn-h">สำรับไพ่</div>${X.items.map((i) => `<div class="sn-row"><span style="flex:1">${esc(i.name)} <span class="sn-tag">${i.n} แบบ</span></span>${b("give", "ใส่กระเป๋าฉัน", "sm", `data-id="${esc(i.id)}"`)}</div>`).join("")}
      <div class="sn-mu">${X.bag ? "ไอเท็มอยู่ในคลังแล้ว เอาไปวางขายได้ที่หน้าร้านค้า" : "ยังต่อกับระบบกระเป๋าไม่ได้"}</div></div>
    ${X.circles.map((c) => `<div class="sn-card"><div class="sn-row"><b style="flex:1">วงของ ${esc(c.host)}</b><span class="sn-tag">${c.phase === "play" ? "กำลังเล่น" : "รอเริ่ม"}</span><span class="sn-tag">${c.away === null ? "อยู่คนละที่กับคุณ" : `ห่าง ${c.away} ม.`}</span></div>
      <div class="sn-mu">${c.names.map(esc).join(", ")}${c.bet ? ` · เดิมพันคนละ ${num(c.bet)} ${esc(X.coin)}` : ""}</div><div class="sn-row" style="justify-content:flex-end">${b("stop", "เก็บวงนี้ คืนเงิน", "sm d", `data-id="${esc(c.id)}" data-name="${esc(c.host)}"`)}</div></div>`).join("") || `<div class="empty">ตอนนี้ไม่มีใครเล่น</div>`}`;
  const field = (k, label, unit) => `<div class="sn-row"><span class="sn-lb">${label}</span><input class="in" type="number" id="sn-${k}" data-keep="no" value="${X.set[k]}" style="width:100px"> ${unit} ${b("set", "ตั้ง", "sm", `data-k="${k}"`)}</div>`;
  const sw = (k, label) => `<div class="sn-row"><span class="sn-lb">${label}</span>${b("sw", X.set[k] ? "เปิดอยู่ กดเพื่อปิด" : "ปิดอยู่ กดเพื่อเปิด", X.set[k] ? "sm p" : "sm", `data-k="${k}"`)}</div>`;
  const pose = (k, label) => `<div class="sn-row"><span class="sn-lb">${label}</span><select id="sn-${k}">${X.poses.map(([i, n]) => `<option value="${esc(i)}" ${i === X.set[k] ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>`;
  const setTab = () => `<div class="sn-card"><div class="sn-h">เปิดปิด</div>${sw("on", "ไพ่ไฟตำนาน")}${sw("betOn", "เล่นแบบเดิมพัน")}${sw("botOn", "เล่นกับบอท")}${sw("sound", "เสียงให้คนรอบวงได้ยิน")}${field("betMax", "วางได้สูงสุด", esc(X.coin))}</div>
    <div class="sn-card"><div class="sn-h">ท่านั่ง</div><div class="sn-mu">ผู้เล่นเปลี่ยนท่าเองได้ · นั่งอยู่ในวงแล้วปรับ จะเห็นผลทันที · ลอย = ใส่ค่าลบ จม = ใส่ค่าบวก</div>${pose("floor", "ท่าเริ่มต้น")}${pose("botPose", "ท่าบอท")}${field("turn", "ตัวเฉียง", "องศา")}${field("ring", "ห่างกองไพ่", "ซม. (มีผลวงถัดไป)")}${field("floorZ", "ความสูง", "ซม.")}${field("botZ", "ความสูงบอท", "ซม. (มีผลวงถัดไป)")}</div>
    <div class="sn-card"><div class="sn-h">กองไพ่</div>${field("near", "เห็นเพชรในระยะ", "ซม.")}</div>`;
  const zoneTab = () => `<div class="sn-card"><div class="sn-h">เพิ่มเขตห้ามเล่น</div><div class="sn-mu">ยืนกลางห้อง ใส่ชื่อกับรัศมี แล้วกดเพิ่ม เช่น ห้องเรียนปรุงยา · ใช้กับชุดหมากรุกพกพาด้วย</div><div class="sn-row"><input class="in" id="sn-zname" maxlength="40" placeholder="ชื่อเขต" style="flex:1;min-width:140px"><input class="in" type="number" id="sn-zr" value="15" style="width:80px"> เมตร ${b("zoneAdd", "เพิ่มตรงนี้", "p")}</div></div>
    ${X.zones.map((z) => `<div class="sn-card"><div class="sn-row"><b style="flex:1">${esc(z.name)}</b>${z.inside ? `<span class="sn-tag">คุณอยู่ในเขตนี้</span>` : ""}<span class="sn-tag">รัศมี ${z.r} ม.</span>${b("zoneDel", "ลบ", "sm d", `data-id="${esc(z.id)}" data-name="${esc(z.name)}"`)}</div></div>`).join("") || `<div class="empty">ยังไม่มีเขตห้ามเล่น เล่นได้ทุกที่</div>`}`;
  const logTab = () => `<div class="sn-card">${X.log.length ? `<table class="sn-t"><tr><th>เวลา</th><th>คนเล่น</th><th>ผล</th><th>เงิน</th></tr>${X.log.map((l) => `<tr><td>${at(l.t)}</td><td>${(l.names || []).map(esc).join(", ")}</td><td>${l.win ? `<b>${esc(l.win)}</b> ชนะ` : "ไม่มีผู้ชนะ"}<div class="sn-mu">${esc(WHY[l.why] || l.why)}</div></td><td>${l.bet ? `${num(l.bet)} ต่อคน` : "-"}</td></tr>`).join("")}</table>` : `<div class="empty">ยังไม่มีประวัติ</div>`}</div>`;
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด</div>`;
    return `<div class="tabs">${[["now", `วงไพ่ (${X.circles.length})`], ["set", "ตั้งค่า"], ["zone", `เขตห้ามเล่น (${X.zones.length})`], ["log", "ประวัติ"]].map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-sn="tab" data-v="${k}">${l}</button>`).join("")}</div>${tab === "set" ? setTab() : tab === "zone" ? zoneTab() : tab === "log" ? logTab() : nowTab()}`;
  }
  function click(e) {
    const el = e.target.closest("[data-sn]"); if (!el || el.disabled) return !!el;
    const d = el.dataset, a = d.sn;
    if (a === "tab") { tab = d.v; SX.renderAll(); }
    else if (a === "sw") act("set", { k: d.k, v: !X.set[d.k] });
    else if (a === "set") act("set", { k: d.k, v: $(`sn-${d.k}`).value });
    else if (a === "zoneAdd") act("zoneAdd", { name: $("sn-zname").value, r: $("sn-zr").value });
    else if (a === "zoneDel") SX.askText("ลบเขต", `ลบเขต ${d.name}? หลังจากนี้เล่นไพ่และกางหมากรุกตรงนั้นได้`, null, () => act("zoneDel", { id: d.id }), { ok: "ลบ", danger: true });
    else if (a === "stop") SX.askText("เก็บวงไพ่", `เก็บวงของ ${d.name}? ไม่นับผล และคืนเงินให้ทุกคน`, null, () => act("stop", { id: d.id }), { ok: "เก็บวงไพ่", danger: true });
    else act(a, { id: d.id });
    return true;
  }
  function change(e) { if (!["sn-floor", "sn-botPose"].includes(e.target.id)) return false; act("set", { k: e.target.id.slice(3), v: e.target.value }); return true; }
  SX.registerPage(ID, { render, click, change, data(d) { X = d; return true; } });
})();
