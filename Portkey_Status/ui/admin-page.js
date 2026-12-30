// =====================================================================
// Portkey_Status v1.11.0: หน้า "สถานะ Discord" ในเมนู Home (sixski-admin)
// แค่แสดงผลและส่งปุ่มที่กด · สิทธิ์ตรวจที่เซิร์ฟทุกครั้ง · URL เต็มของ Webhook ไม่ถูกส่งมาที่นี่
// =====================================================================
(() => {
  const ID = "dcstatus";
  const SX = window.SX; if (!SX) return;
  const { esc } = SX;
  const act = (t, d) => SX.act(ID, t, d);
  let X = null, endAt = 0;
  const right = (v) => `<span class="v">${v}</span><span class="ch">›</span>`;
  const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? "เมื่อสักครู่" : `${Math.round(s / 60)} นาทีที่แล้ว`; };

  const left = () => { const s = X && X.plan ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : 0; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  setInterval(() => { const e = document.getElementById("dcs-left"); if (e) e.textContent = left(); }, 500);
  const MINS = [[0, "ทันที", "นับถอยหลัง 10 วินาที"], [1, "1 นาที"], [3, "3 นาที"], [5, "5 นาที"], [10, "10 นาที"], [15, "15 นาที"]];
  // เลือกเวลา → ใส่เหตุผล (ต้องใส่) → ส่ง
  function emergency() {
    SX.pickList("รีสตาร์ทฉุกเฉิน ในอีกกี่นาที", MINS, "", (v) => {
      const m = MINS.find((x) => String(x[0]) === String(v)); if (!m) return true;
      SX.askText(`รีสตาร์ท: ${m[1]}`, `ผู้เล่น ${Number(X.online)} คนจะหลุดจากเกม · เหตุผลเก็บในประวัติแอดมินเท่านั้น ผู้เล่นไม่เห็น`, "เหตุผล (ต้องใส่) เช่น อัปสคริปต์ใหม่", (why) => { if (!why) { SX.toast("ใส่เหตุผลก่อน", false); return false; } act("now", { mins: m[0], why }); return true; }, { ok: "รีสตาร์ท", danger: true, max: 120 });
      return false;
    });
  }
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    const st = X.stat || {}, dis = !X.set;
    const status = dis ? "ใส่ลิงก์ก่อน" : st.lastErr ? `⚠️ ส่งไม่ได้: ${esc(st.lastErr)}` : st.lastOk ? `✅ ส่งล่าสุด ${ago(st.lastOk)}` : "ยังไม่เคยส่ง";
    const tg = (k, a, b, off = dis) => SX.row("", "", a, b, SX.sw(X[k], `data-dcs="toggle" data-key="${k}"`, off), false);
    return [`<div class="sec h">สถานะเซิร์ฟใน Discord</div><div class="sec">ใน Discord: ห้องที่ต้องการ › ⚙ แก้ไขห้อง › การเชื่อมต่อ › Webhooks › Webhook ใหม่ › คัดลอก URL แล้ววางที่นี่</div>`,
      SX.row('data-dcs="url"', `<span class="ic">🔗</span>`, "ลิงก์ Webhook", X.set ? esc(X.url) : "กดเพื่อวางลิงก์", right(X.set ? "เปลี่ยน" : "ใส่")),
      SX.row('data-dcs="address"', `<span class="ic">🎮</span>`, "ไอพีสำหรับปุ่มเข้าเซิร์ฟ", X.address ? esc(X.address) + (X.plainLink ? " · Discord ไม่รับปุ่ม ใช้ลิงก์ในการ์ดแทน" : "") : "ยังไม่ใส่ = ไม่มีปุ่ม", right(X.address ? "เปลี่ยน" : "ใส่")),
      SX.row('data-dcs="name"', `<span class="ic">🏷</span>`, "ชื่อที่โชว์ใน Discord", esc(X.name), right("เปลี่ยน")),
      `<div class="sec">ส่งอะไรบ้าง</div>`,
      tg("card", "แสดงการ์ดสถานะ", "แก้การ์ดใบเดิมทุก 1 นาที"),
      tg("players", "แสดงจำนวนผู้เล่น", `ตอนนี้ ${Number(X.online)} / ${Number(X.max)}`),
      tg("houses", "แสดงจำนวนนักเรียนแต่ละบ้าน", X.dorm ? "ออนไลน์ / ทั้งหมด" : "⚠️ ไม่พบ Portkey_Dormitory"),
      tg("announce", "ส่งข้อความตอนเซิร์ฟเปิด", esc(X.openText)),
      `<div class="sec">รีเซิร์ฟ</div>`,
      SX.row('data-dcs="times"', `<span class="ic">🔁</span>`, "เวลารีเซิร์ฟ", X.times ? `${esc(X.times)} (เวลาไทย)` : "ไม่ได้ตั้ง", right("เปลี่ยน")),
      tg("warn", "เตือนก่อนรีเซิร์ฟ 15, 10, 5 และ 2 นาที", X.onScreen ? "ริบบิ้นประกาศ ธงแดงนับถอยหลัง แชท และ Discord · แก้ข้อความได้ที่ แจ้งเตือน › รีเซิร์ฟ" : "ใน Discord และแชทเกม · ⚠️ ริบบิ้นและธงแดงต้องมี sixski-hud 3.6.0", false),
      tg("auto", "รีเซิร์ฟอัตโนมัติตามเวลา", X.launcher ? "✅ เปิดเซิร์ฟด้วย start-server.bat อยู่" : "⚠️ ต้องเปิดเซิร์ฟด้วย start-server.bat", false),
      X.plan ? SX.row("", `<span class="ic">⏳</span>`, `${X.plan.kind === "stop" ? "เซิร์ฟจะปิด" : "เซิร์ฟจะรี"}ในอีก <b id="dcs-left">${left()}</b>`, "กดยกเลิกได้จนกว่าจะครบเวลา ระบบจะบอกผู้เล่นให้", `<button class="btn d" data-dcs="cancel">ยกเลิก</button>`, false)
        : SX.row("", `<span class="ic">⚡</span>`, "รีสตาร์ทฉุกเฉิน", X.launcher ? "เลือกเวลาได้ ไม่เกิน 15 นาที" : "⚠️ ต้องเปิดเซิร์ฟด้วย start-server.bat", `<button class="btn d" data-dcs="now"${X.launcher ? "" : " disabled"}>รีสตาร์ท</button>`, false),
      `<div class="sec">${status}</div>`,
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><button class="btn p" data-dcs="test"${dis ? " disabled" : ""}>ทดสอบส่ง</button><button class="btn" data-dcs="restart"${dis || !X.card ? " disabled" : ""}>${X.restarting ? "ยกเลิกแจ้งรีสตาร์ท" : "แจ้งว่ากำลังรีสตาร์ท"}</button>${X.set ? `<button class="btn d" data-dcs="clear">เลิกส่งไป Discord</button>` : ""}</div>`,
    ].join("");
  }
  function click(e) {
    const el = e.target.closest("[data-dcs]");
    if (!el || !X) return false;
    if (el.disabled) return true;
    const a = el.dataset.dcs;
    if (a === "url") SX.askText("ลิงก์ Webhook", "วางลิงก์ที่คัดลอกจาก Discord · อย่าส่งลิงก์นี้ให้ใคร", "https://discord.com/api/webhooks/…", (v) => { if (v) act("url", { url: v }); }, { max: 300 });
    else if (a === "clear") SX.askText("เลิกส่งไป Discord?", "ลบการ์ดในห้อง และลบลิงก์ Webhook ออกจากเซิร์ฟ", null, () => act("url", { url: "" }), { ok: "เลิกส่ง", danger: true });
    else if (a === "address") SX.askText("ไอพีสำหรับปุ่มเข้าเซิร์ฟ", "ไอพีหรือโดเมนที่ผู้เล่นใช้เข้า ใส่พอร์ตต่อท้ายได้ · คนที่กดปุ่มจะเห็นไอพีนี้ · เว้นว่าง = ไม่มีปุ่ม", "203.0.113.10:27015", (v) => act("address", { address: v }), { value: X.address });
    else if (a === "name") SX.askText("ชื่อที่โชว์ใน Discord", "", "ชื่อเซิร์ฟ", (v) => act("name", { name: v }), { value: X.name, max: 60 });
    else if (a === "times") SX.askText("เวลารีเซิร์ฟ", "เวลาไทย คั่นด้วยจุลภาค · เว้นว่าง = ไม่แสดงและไม่เตือน", "06:00, 18:00", (v) => act("times", { times: v }), { value: X.times });
    else if (a === "toggle") act("toggle", { key: el.dataset.key, on: !X[el.dataset.key] });
    else if (a === "now") emergency();
    else if (a === "cancel") act("cancel", {});
    else if (a === "test") act("test", {});
    else if (a === "restart") act("restart", { on: !X.restarting });
    else return false;
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; if (d && d.plan) endAt = Date.now() + d.plan.left * 1000; return true; } });
})();
