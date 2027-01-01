// =====================================================================
// Portkey_Boat v0.2.1: หน้า ⛵ รับเด็กใหม่ ในเมนู ADMIN (sixski-admin v1.9.0+)
// แท็บตามลำดับที่ต้องทำ: พี่พรีเฟ็ค → เรือ → ขึ้นฝั่ง → บทพูด → รถไฟ → ผู้เล่น
// =====================================================================
(() => {
  const ID = "boat", SX = window.SX; if (!SX) return;
  const { esc } = SX, act = (t, d) => SX.act(ID, t, d || {});
  let X = null, tab = "guide", step = 10, seat = 0;
  const TABS = [["guide", "1 พี่พรีเฟ็ค"], ["boat", "2 เรือ"], ["land", "3 ขึ้นฝั่ง"], ["lines", "บทพูด"], ["train", "รถไฟ"], ["who", "ผู้เล่น"]];
  const LN = { follow: "ออกเดิน", prefect: "แนะนำตัว", train: "นั่งรถไฟมา", friends: "ทักเพื่อน", ask: "ถามบ้าน", gryffindor: "ตอบ กริฟฟินดอร์", hufflepuff: "ตอบ ฮัฟเฟิลพัฟ", ravenclaw: "ตอบ เรเวนคลอ", slytherin: "ตอบ สลิธีริน", ghosts: "ผีในปราสาท", castle: "ฮอกวอตส์ใหญ่", lake: "ในทะเลสาบ", ready: "ก่อนถึงท่าเรือ", boat: "ให้ขึ้นเรือ" };
  const AX = { x: "หน้า / หลัง", y: "ขวา / ซ้าย", z: "สูง / ต่ำ", yaw: "หมุน", pitch: "ก้ม / เงย", roll: "เอียง", scale: "ขนาด", power: "ความสว่าง", tip: "ระยะถึงปลายไม้", up: "ความสูงตอนเดินชูไม้", rate: "ก้าวเร็ว / ช้า" };
  const chip = (a, label, c = "", more = "") => `<span class="bo-chip ${c}" data-bo="${a}" ${more}>${label}</span>`;
  const chips = (...a) => `<div class="bo-chips">${a.join("")}</div>`;
  const sec = (t) => `<div class="sec h">${t}</div>`;
  const val = (v) => `<span class="v">${v}</span><span class="ch">›</span>`;
  const far = (m) => (m == null ? "ยังไม่ได้ตั้ง" : `ตั้งแล้ว · ห่างคุณ ${m} ม.`);
  const R = (k, label, sub, v) => SX.row(`data-bo="edit" data-k="${k}"`, "", label, sub, val(v));
  const sw = (k, label, sub) => SX.row("", "", label, sub, SX.sw(X.cfg[k], `data-bo="toggle" data-k="${k}"`), false);
  /** แถวปรับค่า: ระยะใช้ก้าวที่เลือก · ขนาดและแสงทีละ 0.1 */
  function axes(what, o, keys, i, names = {}) {
    return keys.map((k) => { const s = k === "scale" && what === "wand" ? 0.01 : k === "scale" || k === "power" || k === "rate" ? 0.1 : step, m = (v, t) => `<button class="btn sm" data-bo="nudge" data-w="${what}" data-k="${k}" data-v="${v}" ${i == null ? "" : `data-i="${i}"`}>${t}</button>`;
      return SX.row("", "", names[k] || AX[k], "", `<span class="bo-ax">${m(-s, "−")}<span class="v">${what === "dock" && k !== "yaw" ? "" : o[k]}</span>${m(s, "＋")}</span>`, false); }).join("");
  }
  const steps = () => chips(...[1, 5, 10, 50].map((n) => chip("step", `ทีละ ${n}`, n === step ? "on" : "", `data-n="${n}"`)));
  /** บันทึกจากการเดินหรือบินจริง · ปักเองเหลือไว้แก้เล็กน้อย */
  const recBar = (list, how) => (X.rec === list ? chips(chip("recStop", "⏹ จบ บันทึกเส้นทางนี้", "g"), chip("recCancel", "ยกเลิก", "r")) : chips(chip("rec", "⏺ เริ่มบันทึก", "r", `data-l="${list}"`))) + `<div class="bo-tip">${how}</div>`;
  function points(list, arr) {
    return SX.row("", "", `ปักแล้ว ${arr.length} จุด`, arr.length ? `จุดล่าสุดห่างคุณ ${arr[arr.length - 1] == null ? "-" : arr[arr.length - 1]} ม.` : "ยังไม่มีจุด", "", false)
      + chips(chip("add", "📍 ปักจุดตรงนี้", "g", `data-l="${list}"`), chip("undo", "↶ ลบจุดล่าสุด", "", `data-l="${list}"`), chip("clear", "ล้างทั้งหมด", "r", `data-l="${list}"`));
  }
  const nameIn = (l, id) => esc((l.find(([k]) => k === id) || ["", "?"])[1]);

  const PAGE = {
    guide() {
      const c = X.cfg, p = X.plan;
      return sec("จุดยืนรอ") + SX.row("", "", "พี่พรีเฟ็คที่สถานี", far(X.d.stand), "", false) + chips(chip("stand", "📍 วางพี่พรีเฟ็คตรงนี้", "g"), chip("goto", "วาร์ปไปดู", "", 'data-to="stand"'))
        + sec("ทางเดินไปท่าเรือ") + recBar("walk", "ยืนข้างพี่ กดเริ่มบันทึก ปิดเมนู เดินไปท่าเรือ แล้วเปิดเมนูกดจบ · จุดที่กดจบ = จุดยืนรอเรือบนท่า · เดินธรรมดา อย่ากระโดดหรือบิน") + points("walk", X.walk)
        + (p ? SX.row("", "", `ยาว ${p.m} ม. · เดินราว ${p.sec} วิ`, `เงียบนานสุด ${p.gap} วิ${p.more ? ` · ควรอัดเพิ่ม ${p.more} ประโยค` : ""}${p.dropped.length ? ` · ทางสั้น ไม่พูด: ${p.dropped.map((x) => LN[x]).join(", ")}` : ""}`, "", false) : "")
        + chips(chip("testWalk", "▶ ลองเดิน", "y"), chip("stop", "⏹ หยุดทดสอบ"))
        + sec("ตั้งค่า") + R("waitSec", "รอรวมกลุ่ม", "นับจากคนแรกที่กด F", `${c.waitSec} วิ`) + R("walkSpeed", "ความเร็วเดิน", "เดินปกติ 150 · วิ่งเหยาะ 475", c.walkSpeed)
        + sec("หน้าตาและชุด") + ["m", "f"].map((g) => SX.row("", "", g === "m" ? "พี่ผู้ชาย" : "พี่ผู้หญิง", c.looks[g] ? "ใช้หน้าตาที่คัดลอกไว้" : "พรีเฟ็คของเกม", `<button class="btn sm" data-bo="look" data-g="${g}">ใช้ของฉันตอนนี้</button>${c.looks[g] ? `<button class="btn sm d" data-bo="lookOff" data-g="${g}">คืนเดิม</button>` : ""}`, false)).join("")
        + sec("ท่าเดิน") + chips(...X.gaits.map(([id, n]) => chip("set", n, id === c.wand.gait ? "on" : "", `data-k="gait" data-v="${id}"`))) + `<div class="bo-tip">เลือกแล้วกด ▶ ลองเดิน ดูของจริง · เท้าดูลื่น = ปรับก้าวเร็ว/ช้า หรือเปลี่ยนแบบ</div>` + (c.wand.gait === "walk" ? "" : axes("wand", c.wand, ["rate", "up"]))
        + sec("ดวงไฟปลายไม้ (Lumos)") + chips(...X.glows.map(([id, n]) => chip("set", n, id === c.wand.glow ? "on" : "", `data-k="glow" data-v="${id}"`)))
        + `<div class="bo-tip">1) กดทิศจนดวงไฟอยู่แนวเดียวกับไม้ 2) ปรับระยะให้ถึงปลายไม้ 3) ปรับขนาด</div>` + chips(...[0, 1, 2, 3, 4, 5].map((i) => chip("dir", `ทิศ ${i + 1}`, i === c.wand.dir ? "on" : "", `data-n="${i}"`))) + steps() + axes("wand", c.wand, ["tip", "scale", "x", "y", "z"], null, { x: "ขยับละเอียด 1", y: "ขยับละเอียด 2", z: "ขยับละเอียด 3" })
        + SX.row("", "", "แสงส่องรอบตัวพี่", "เปิดถ้ากลางคืนมืดไป", SX.sw(c.wand.light, 'data-bo="light"'), false) + (c.wand.light ? axes("wand", c.wand, ["power"]) : "");
    },
    boat() {
      const c = X.cfg; seat = Math.min(seat, c.seats.length - 1);
      return sec("จุดจอด") + SX.row("", "", "เรือที่ท่า", far(X.d.dock), "", false)
        + chips(chip("dock", "📍 วางเรือตรงหน้าฉัน", "g"), chip("sample", X.sample ? "เก็บเรือตัวอย่าง" : "👁 แสดงเรือตัวอย่าง", X.sample ? "on" : ""), chip("goto", "วาร์ปไปท่าเรือ", "", 'data-to="dock"'))
        + R("boat", "แบบเรือ", "", nameIn(X.boats, c.boat)) + steps() + axes("dock", {}, ["x", "y", "z", "yaw"]) + chips(chip("fwd", `หัวเรือหันผิดด้าน หมุนโมเดล 90° (${c.fwd}°)`))
        + sec("เส้นทางเรือ") + recBar("route", "กดเริ่มบันทึกที่ท่าเรือ ปิดเมนู ขี่ไม้กวาดไปโรงเรือตามทางที่อยากให้เรือแล่น แล้วเปิดเมนูกดจบ · บินสูงได้ ใช้แค่ตำแหน่ง · จุดที่กดจบ = ที่จอดในโรงเรือ") + points("route", X.route)
        + (X.ride ? SX.row("", "", `ยาว ${X.ride.m} ม. · แล่นราว ${X.ride.sec} วิ`, "", "", false) : "") + R("boatSpeed", "ความเร็วเรือ", "ซม. ต่อวินาที", c.boatSpeed) + chips(chip("testRide", "▶ ลองนั่งเรือ", "y"), chip("stop", "⏹ หยุดทดสอบ"))
        + sec(`ที่นั่ง ${c.seats.length} ที่`) + chips(...[1, 2, 3, 4].map((n) => chip("seats", `${n} ที่`, n === c.seats.length ? "on" : "", `data-n="${n}"`))) + R("pose", "ท่านั่ง", "", nameIn(X.poses, c.pose))
        + chips(...c.seats.map((_, i) => chip("seat", `ปรับที่ ${i + 1}`, i === seat ? "on" : "", `data-n="${i}"`))) + axes("seat", c.seats[seat], ["x", "y", "z", "yaw"], seat)
        + sec("โคมหัวเรือ") + SX.row("", "", "แขวนโคมไฟดาวจันทร์", "", SX.sw(c.lantern.on, 'data-bo="lanternOn"'), false) + axes("lantern", c.lantern, ["x", "y", "z", "yaw", "scale", "power"]);
    },
    land() {
      const c = X.cfg;
      return sec("จุดขึ้นฝั่ง") + SX.row("", "", "เด็กใหม่ลงตรงนี้", far(X.d.land), "", false) + chips(chip("land", "📍 ตั้งตรงที่ยืน", "g"), chip("goto", "วาร์ปไปดู", "", 'data-to="land"'))
        + sec("ข้อความตอนเห็นปราสาท") + R("title", "บรรทัดใหญ่", "", esc(c.title)) + R("sub", "บรรทัดเล็ก", "", esc(c.sub) || "-") + SX.row("", "", "ขึ้นตอนไหน", "ไปอยู่ตรงที่เห็นปราสาทชัด แล้วกดปุ่ม", `<span class="v">${Math.round((c.titleS == null ? 0.55 : c.titleS) * 100)}% ของทาง</span>`, false) + chips(chip("titleHere", "📍 ขึ้นตรงนี้", "g"))
        + sec("แสงทองนำทาง") + SX.row("", "", "ปลายทาง", X.target === "set" ? "ตั้งเอง" : X.target === "auto" ? "จุดลงทะเบียนของระบบคัดสรรบ้าน" : "ไม่พบ กรุณาตั้งเอง", `<span class="v">${X.d.target == null ? "" : `${X.d.target} ม.`}</span>`, false) + chips(chip("target", "📍 ตั้งตรงที่ยืน", "g"), chip("targetAuto", "ใช้ของระบบคัดสรรบ้าน"), chip("goto", "วาร์ปไปดู", "", 'data-to="target"'))
        + `<div class="bo-tip">ถ้าเกมหาทางไม่เจอ จะขึ้นป้ายบอกระยะแทน · ปักจุดระหว่างทางให้ป้ายพาไปทีละจุดได้</div>` + points("via", X.via);
    },
    lines() {
      return `<div class="bo-tip">พูดตามระยะทาง ระบบจัดให้เอง · ใส่ระยะเป็นเมตรถ้าอยากให้พูดตรงนั้น · แก้ข้อความแล้วเสียงยังเป็นของเดิม</div>` + R("voice", "ความดังเสียงพูด", "มีผลทั้งเซิร์ฟ", `${X.cfg.voice}%`) + chips(chip("hear", "▶ ลองฟัง พี่ผู้ชาย", "y", 'data-g="m"'), chip("hear", "▶ ลองฟัง พี่ผู้หญิง", "y", 'data-g="f"')) + X.lines.map((l) => {
        const at = X.plan && X.plan.at[l.id];
        return sec(LN[l.id] || l.id) + (l.walk ? SX.row(`data-bo="lineAt" data-id="${l.id}"`, "", "พูดตรงไหน", at == null ? "" : `ราว ${at} ม. จากสถานี`, val(l.pin ? "กำหนดเอง" : "อัตโนมัติ")) : "")
          + (l.must ? "" : SX.row("", "", "พูดประโยคนี้", "", SX.sw(l.on, `data-bo="lineOn" data-id="${l.id}"`), false))
          + ["m", "f"].map((g) => SX.row(`data-bo="lineText" data-id="${l.id}" data-g="${g}"`, "", g === "m" ? "ชาย" : "หญิง", esc(l[g]), `<span class="ch">›</span>`)).join("");
      }).join("");
    },
    train() {
      const c = X.cfg, h = (n) => `${String(n).padStart(2, "0")}:00`;
      return sec("รถไฟมาตอนไหน") + SX.row("", "", "ตอนนี้", "", `<span class="v">${esc(X.trainText)}</span>`, false) + sw("trainAlways", "จอดตลอดเวลา", "เปิด = ไม่ใช้เวลาข้างล่าง")
        + (c.trainAlways ? "" : R("trainFrom", "มาถึง", "เวลาในเกม", h(c.trainFrom)) + R("trainTo", "ออกไป", "เวลาในเกม", h(c.trainTo)))
        + sec("เสียงและตำแหน่ง") + sw("trainMute", "ปิดเสียงรถไฟ", "ทั้งเซิร์ฟ") + R("trainShift", "เลื่อนขบวน", "เมตร · บวก = ไปข้างหน้า · ลบ = ถอยหลัง", `${c.trainShift} ม.`);
    },
    who() {
      const ST = { walk: "กำลังเดิน", dock: "รอเรือ", ride: "อยู่บนเรือ" };
      return X.players.map((p) => SX.row("", "", esc(p.name), p.isNew ? ST[p.stage] || "เด็กใหม่" : "เคยมาแล้ว", p.isNew ? "" : `<button class="btn sm" data-bo="reset" data-id="${esc(p.id)}">ให้นั่งเรือใหม่</button>`, false)).join("") || `<div class="empty">ไม่มีผู้เล่น</div>`;
    },
  };
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="bo">${X.missing.length ? `<div class="bo-warn">ยังขาด: ${X.missing.map(esc).join(" · ")} · ตั้งครบแล้วระบบเริ่มเอง</div>` : ""}
      ${sw("on", "เปิดระบบรับเด็กใหม่", X.ready ? "ทำงานอยู่" : X.cfg.on ? "รอตั้งจุดให้ครบ" : "ปิดอยู่")}${sw("train", "รถไฟด่วนฮอกวอตส์จอดที่ชานชาลา", esc(X.trainText))}${sw("night", "ท้องฟ้ากลางคืนบนเรือ", "เห็นเฉพาะคนบนเรือ")}
      ${chips(...TABS.map(([k, n]) => chip("tab", n, k === tab ? "on" : "", `data-t="${k}"`)))}${PAGE[tab]()}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "เรือเด็กใหม่" · v${esc(X.version)}</div></div>`;
  }
  const ask = (title, text, cur, fn, max = 60) => SX.askText(title, text, String(cur), (v) => fn(v.trim()), { value: String(cur), max, ok: "บันทึก" });
  function edit(k) {
    const c = X.cfg, pick = (t, l, cur) => SX.pickList(t, l.map(([id, n]) => [id, n, ""]), cur, (v) => { act("set", { [k]: v }); });
    if (k === "boat") return pick("แบบเรือ", X.boats, c.boat);
    if (k === "pose") return pick("ท่านั่ง", X.poses, c.pose);
    const T = { waitSec: ["รอรวมกลุ่ม", "3–120 วินาที"], walkSpeed: ["ความเร็วเดิน", "80–475 (เดินปกติ 150)"], boatSpeed: ["ความเร็วเรือ", "100–1500 ซม. ต่อวินาที"], voice: ["ความดังเสียงพูด", "10–100 %"], trainFrom: ["รถไฟมาถึง", "ชั่วโมงในเกม 0–23"], trainTo: ["รถไฟออกไป", "ชั่วโมงในเกม 0–23"], trainShift: ["เลื่อนขบวน", "-300 ถึง 300 เมตร"], title: ["บรรทัดใหญ่", "ไม่เกิน 30 ตัว"], sub: ["บรรทัดเล็ก", "ไม่เกิน 60 ตัว"] }[k];
    if (T) ask(T[0], T[1], c[k], (v) => { act("set", { [k]: v }); });
    return undefined;
  }
  function click(e) {
    const el = e.target.closest("[data-bo]"); if (!el || el.disabled) return !!e.target.closest(".bo");
    const d = el.dataset, a = d.bo;
    if (a === "tab") { tab = d.t; SX.renderAll(); } else if (a === "step") { step = Number(d.n); SX.renderAll(); } else if (a === "seat") { seat = Number(d.n); SX.renderAll(); }
    else if (a === "edit") edit(d.k);
    else if (a === "toggle") act("set", { [d.k]: !X.cfg[d.k] });
    else if (a === "nudge") act("nudge", { what: d.w, k: d.k, v: Number(d.v), ...(d.i == null ? {} : { i: Number(d.i) }) });
    else if (a === "set") act("set", { [d.k]: d.v });
    else if (a === "dir") act("set", { dir: Number(d.n) });
    else if (a === "light") act("set", { light: !X.cfg.wand.light });
    else if (a === "hear") act("hear", { g: d.g });
    else if (a === "rec") { if ((d.l === "walk" ? X.walk : X.route).length) SX.askText("บันทึกเส้นทางใหม่", "กดจบแล้วจะแทนที่เส้นทางเดิม เริ่มเลยไหม", null, () => { act("rec", { list: d.l }); }, { ok: "เริ่ม" }); else act("rec", { list: d.l }); }
    else if (a === "add" || a === "undo") act(a, { list: d.l });
    else if (a === "clear") SX.askText("ล้างจุดทั้งหมด", "ต้องปักใหม่ทั้งหมด ล้างเลยไหม", null, () => { act("clear", { list: d.l }); }, { ok: "ล้าง", danger: true });
    else if (a === "seats") act("seats", { n: Number(d.n) });
    else if (a === "goto") act("goto", { to: d.to });
    else if (a === "look") act("look", { g: d.g }); else if (a === "lookOff") act("look", { g: d.g, clear: true });
    else if (a === "targetAuto") act("target", { auto: true });
    else if (a === "reset") act("reset", { id: d.id });
    else if (a === "lineOn") { const l = X.lines.find((x) => x.id === d.id); act("line", { id: d.id, on: !l.on }); }
    else if (a === "lineAt") { const l = X.lines.find((x) => x.id === d.id); ask(LN[d.id], `กี่เมตรจากสถานี${X.plan ? ` 0–${X.plan.m}` : ""} · เว้นว่าง = อัตโนมัติ`, l.pin && X.plan && X.plan.at[d.id] != null ? X.plan.at[d.id] : "", (v) => { act("line", { id: d.id, atM: v }); }, 5); }
    else if (a === "lineText") { const l = X.lines.find((x) => x.id === d.id); ask(`${LN[d.id]} (${d.g === "m" ? "ชาย" : "หญิง"})`, "แก้เฉพาะตัวหนังสือบนจอ · เว้นว่าง = ข้อความเดิม", l[d.g], (v) => { act("line", { id: d.id, [d.g]: v }); }, 200); }
    else act(a);      // ปุ่มที่ไม่มีค่า: stand dock sample fwd lanternOn land target titleHere testWalk testRide stop recStop recCancel
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
