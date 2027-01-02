// =====================================================================
// Portkey_Boat v0.7.0: หน้า ⛵ รับเด็กใหม่ ในเมนู ADMIN (sixski-admin v1.9.0+)
// แท็บตามลำดับที่ต้องทำ: สถานี → เรือ → ขึ้นฝั่ง → รายการแนะนำ → รถไฟ → ผู้เล่น
// =====================================================================
(() => {
  const ID = "boat", SX = window.SX; if (!SX) return;
  const { esc } = SX, act = (t, d) => SX.act(ID, t, d || {});
  let X = null, tab = "start", step = 10, seat = 0;
  const TABS = [["start", "1 สถานี"], ["boat", "2 เรือ"], ["land", "3 ขึ้นฝั่ง"], ["list", "รายการแนะนำ"], ["train", "รถไฟ"], ["who", "ผู้เล่น"]];
  const AX = { x: "X · หน้า / หลัง", y: "Y · ขวา / ซ้าย", z: "Z · สูง / ต่ำ", yaw: "หมุน", pitch: "ก้ม / เงย", roll: "เอียง", scale: "ขนาด", power: "ความสว่าง" };
  const chip = (a, label, c = "", more = "") => `<span class="bo-chip ${c}" data-bo="${a}" ${more}>${label}</span>`;
  const chips = (...a) => `<div class="bo-chips">${a.join("")}</div>`;
  const sec = (t) => `<div class="sec h">${t}</div>`;
  const val = (v) => `<span class="v">${v}</span><span class="ch">›</span>`;
  const far = (m) => (m == null ? "ยังไม่ได้ตั้ง" : `ตั้งแล้ว · ห่างคุณ ${m} ม.`);
  const R = (k, label, sub, v) => SX.row(`data-bo="edit" data-k="${k}"`, "", label, sub, val(v));
  const sw = (k, label, sub) => SX.row("", "", label, sub, SX.sw(X.cfg[k], `data-bo="toggle" data-k="${k}"`), false);
  /** แถวปรับค่า: ระยะใช้ก้าวที่เลือก · ขนาดและแสงทีละ 0.1 */
  function axes(what, o, keys, i, names = {}) {
    return keys.map((k) => { const s = k === "scale" || k === "power" ? 0.1 : step, m = (v, t) => `<button class="btn sm" data-bo="nudge" data-w="${what}" data-k="${k}" data-v="${v}" ${i == null ? "" : `data-i="${i}"`}>${t}</button>`;
      return SX.row("", "", names[k] || AX[k], "", `<span class="bo-ax">${m(-s, "−")}<span class="v">${what === "dock" ? "" : o[k]}</span>${m(s, "＋")}</span>`, false); }).join("");
  }
  const steps = () => chips(...[1, 5, 10, 50].map((n) => chip("step", `ทีละ ${n}`, n === step ? "on" : "", `data-n="${n}"`)));
  /** บันทึกจากการเดินหรือบินจริง · ปักเองเหลือไว้แก้เล็กน้อย */
  const recBar = (list, how) => (X.rec && X.rec !== list ? `<div class="bo-tip">กำลังบันทึกอีกทางอยู่ กดจบอันนั้นก่อน</div>` : X.rec ? chips(chip("recStop", "⏹ จบ บันทึกเส้นทางนี้", "g"), chip("recCancel", "ยกเลิก", "r")) : chips(chip("rec", "⏺ เริ่มบันทึก", "r", `data-l="${list}"`))) + `<div class="bo-tip">${how}</div>`;
  function points(list, arr) {
    return SX.row("", "", `ปักแล้ว ${arr.length} จุด`, arr.length ? `จุดล่าสุดห่างคุณ ${arr[arr.length - 1] == null ? "-" : arr[arr.length - 1]} ม.` : "ยังไม่มีจุด", "", false)
      + chips(chip("add", "📍 ปักจุดตรงนี้", "g", `data-l="${list}"`), chip("undo", "↶ ลบจุดล่าสุด", "", `data-l="${list}"`), chip("clear", "ล้างทั้งหมด", "r", `data-l="${list}"`));
  }
  const nameIn = (l, id) => esc((l.find(([k]) => k === id) || ["", "?"])[1]);

  /** ทางเดินของหิ่งห้อย: เดินบันทึกครั้งเดียว · ยังไม่มี = แสงของเกม (ปักจุดบังคับทางได้) */
  const walk = (id, from, to, via) => { const w = X.walks[id];
    return SX.row("", "", "ทางหิ่งห้อย", !w ? "ยังไม่บันทึก · ใช้แสงของเกมไปก่อน" : w.ok ? `บันทึกแล้ว · ยาว ${w.m} ม.` : "ปลายทางย้ายไปแล้ว กรุณาบันทึกใหม่", w ? `<button class="btn sm" data-bo="walkClear" data-l="${id}">ลบ</button>` : "", false)
      + recBar(id, `กดเริ่มที่${from} ปิดเมนู เดินไป${to} แล้วเปิดเมนูกดจบ · เดินบนพื้น อย่าขี่ไม้กวาด`) + (w && w.ok ? "" : points(via, X[via])); };
  /** ปลายทางของแสงทอง: ใช้ของระบบอื่น หรือตั้งเอง */
  const goal = (k, title, auto, autoText, to, via, from, name) => sec(title) + SX.row("", "", "ปลายทาง", X[k] === "set" ? "ตั้งเอง" : X[k] === "auto" ? auto : "ไม่พบ กรุณาตั้งเอง", `<span class="v">${X.d[k] == null ? "" : `${X.d[k]} ม.`}</span>`, false)
    + chips(chip(k, "📍 ตั้งตรงที่ยืน", "g"), chip("auto", autoText, "", `data-k="${k}"`), chip("goto", "วาร์ปไปดู", "", `data-to="${k}"`), chip("testTrail", "✨ ลองแสง", "y", `data-to="${to}"`)) + walk(to, from, name, via);

  const PAGE = {
    start() {
      return sec("จุดเริ่ม") + SX.row("", "", "เด็กใหม่เกิดตรงนี้", far(X.d.stand), "", false) + chips(chip("stand", "📍 ตั้งตรงที่ยืน", "g"), chip("goto", "วาร์ปไปดู", "", 'data-to="stand"'))
        + `<div class="bo-tip">เด็กใหม่มาถึงในระยะ 60 ม. รายการแนะนำขึ้นเอง ทำหน้า 1 ครบแล้วแสงทองพาไปท่าเรือ (ท่าเรือตั้งที่แท็บ 2)</div>`
        + sec("แสงทองไปท่าเรือ") + chips(chip("testTrail", "✨ ลองแสงจากตรงที่ยืน", "y", 'data-to="dock"'), chip("stop", "⏹ หยุดทดสอบ")) + walk("dock", "จุดเริ่มที่สถานี", "ท่าเรือ", "viaDock")
        + sec("หน้าตาหิ่งห้อย") + R("fly", "แบบหิ่งห้อย", "ใช้กับทั้ง 3 ทาง · เห็นเฉพาะเจ้าตัว", nameIn(X.flies, X.cfg.fly)) + chips(chip("flyShow", "👁 ดูตัวอย่างข้างหน้าฉัน", "y"));
    },
    boat() {
      const c = X.cfg; seat = Math.min(seat, c.seats.length - 1);
      return sec("จุดจอด") + SX.row("", "", "เรือที่ท่า", far(X.d.dock), "", false)
        + chips(chip("dock", "📍 วางเรือตรงหน้าฉัน", "g"), chip("sample", X.sample ? "เก็บเรือตัวอย่าง" : "👁 แสดงเรือตัวอย่าง", X.sample ? "on" : ""), chip("goto", "วาร์ปไปท่าเรือ", "", 'data-to="dock"'))
        + SX.row("", "", "จุดยืนรอเรือบนท่า", far(X.d.pier), `<button class="btn sm" data-bo="pier">ตั้งตรงที่ยืน</button>`, false) + `<div class="bo-tip">วางเรือแล้ว ตรงที่คุณยืนตอนวาง = จุดยืนรอเรือ และปลายทางของแสงทอง</div>`
        + R("boat", "แบบเรือ", "", nameIn(X.boats, c.boat)) + sec("🎯 ลากปรับด้วยลูกศร") + `<div class="bo-tip">ยืนที่ท่าเรือ กดชิ้นที่จะปรับ เมนูปิดให้เอง ลากลูกศร X Y Z แล้วกด Enter บันทึก · สลับชิ้นได้ในหน้าลาก</div>`
        + chips(...c.seats.map((_, i) => chip("drag", `🎯 คนที่ ${i + 1}`, "g", `data-t="seat${i}"`)), c.lantern.on ? chip("drag", "🎯 โคมไฟ", "g", 'data-t="lantern"') : "", chip("drag", "🎯 ตัวเรือ", "g", 'data-t="dock"'))
        + sec("ปรับละเอียดด้วยปุ่ม") + steps() + axes("dock", {}, ["x", "y", "z", "yaw"]) + chips(chip("fwd", `หัวเรือหันผิดด้าน หมุนโมเดล 90° (${c.fwd}°)`))
        + sec("เลื่อนตัวเรืออย่างเดียว") + `<div class="bo-tip">ใช้เมื่อคนนั่งไม่ตรงม้านั่ง หรือเรือเยื้องจากจุดจอด · คนและโคมอยู่ที่เดิม</div>` + axes("hull", c.hull, ["x", "y", "z"])
        + sec("เส้นทางเรือ") + recBar("route", "กดเริ่มบันทึกที่ท่าเรือ ปิดเมนู ขี่ไม้กวาดไปโรงเรือตามทางที่อยากให้เรือแล่น แล้วเปิดเมนูกดจบ · บินสูงได้ ใช้แค่ตำแหน่ง · จุดที่กดจบ = ที่จอดในโรงเรือ") + points("route", X.route)
        + (X.ride ? SX.row("", "", `ยาว ${X.ride.m} ม. · แล่นราว ${X.ride.sec} วิ`, "", "", false) : "") + R("boatSpeed", "ความเร็วเรือ", "ซม. ต่อวินาที", c.boatSpeed) + chips(chip("testRide", "▶ ลองนั่งเรือ", "y"), chip("stop", "⏹ หยุดทดสอบ"))
        + sec(`ที่นั่ง ${c.seats.length} ที่`) + chips(...[1, 2, 3, 4].map((n) => chip("seats", `${n} ที่`, n === c.seats.length ? "on" : "", `data-n="${n}"`))) + R("pose", "ท่านั่ง", "", nameIn(X.poses, c.pose))
        + chips(...c.seats.map((_, i) => chip("seat", `ปรับที่ ${i + 1}`, i === seat ? "on" : "", `data-n="${i}"`)), chip("seat", "ทุกที่พร้อมกัน", seat < 0 ? "on" : "", 'data-n="-1"')) + (seat < 0 ? axes("seatAll", { x: "", y: "", z: "" }, ["x", "y", "z"]) : axes("seat", c.seats[seat], ["x", "y", "z", "yaw"], seat))
        + sec("โคมหัวเรือ") + SX.row("", "", "แขวนโคมไฟดาวจันทร์", "", SX.sw(c.lantern.on, 'data-bo="lanternOn"'), false) + axes("lantern", c.lantern, ["x", "y", "z", "yaw", "scale", "power"]);
    },
    land() {
      const c = X.cfg;
      return sec("จุดขึ้นฝั่ง") + SX.row("", "", "เด็กใหม่ลงตรงนี้", far(X.d.land), "", false) + chips(chip("land", "📍 ตั้งตรงที่ยืน", "g"), chip("goto", "วาร์ปไปดู", "", 'data-to="land"'))
        + sec("ข้อความตอนเห็นปราสาท") + R("title", "บรรทัดใหญ่", "", esc(c.title)) + R("sub", "บรรทัดเล็ก", "", esc(c.sub) || "-") + SX.row("", "", "ขึ้นตอนไหน", "ไปอยู่ตรงที่เห็นปราสาทชัด แล้วกดปุ่ม", `<span class="v">${Math.round((c.titleS == null ? 0.55 : c.titleS) * 100)}% ของทาง</span>`, false) + chips(chip("titleHere", "📍 ขึ้นตรงนี้", "g"))
        + sw("titleBoat", "ขึ้นข้อความบนเรือ", "ปิด = ขึ้นเฉพาะตอนทำครบทุกข้อ")
        + goal("target", "แสงทองไปคัดสรรบ้าน", "จุดลงทะเบียนของระบบคัดสรรบ้าน", "ใช้ของระบบคัดสรรบ้าน", "sort", "via", "จุดขึ้นฝั่ง", "จุดคัดสรรบ้าน") + goal("shop", "แสงทองไปร้านไม้กายสิทธิ์", "ร้านไม้กายสิทธิ์ของระบบร้านค้า", "ใช้ของระบบร้านค้า", "wand", "viaShop", "จุดคัดสรรบ้าน", "ร้านไม้กายสิทธิ์")
        + `<div class="bo-tip">ถ้าเกมหาทางไม่เจอ จะขึ้นป้ายบอกระยะแทน · ปักจุดระหว่างทางตามลำดับ เพื่อบังคับทางที่ผ่านได้</div>`;
    },
    list() {
      const c = X.cfg;
      return sec("ดูตัวอย่างบนจอคุณ") + chips(chip("preview", "👁 หน้า 1", "y", 'data-n="1"'), chip("preview", "👁 หน้า 2", "y", 'data-n="2"'), chip("preview", "👁 ตอนทำครบ", "y", 'data-n="end"'))
        + X.list.map((g) => sec(`หน้า ${g.page} · ${esc(g.head)}`) + g.items.map((x) => SX.row("", "", esc(x.text), x.must ? "ต้องมี" : "", `${x.key ? `<button class="btn sm" data-bo="itemKey" data-id="${x.id}">${esc(x.key)}</button>` : ""}<button class="btn sm" data-bo="itemText" data-id="${x.id}">แก้ข้อความ</button>${x.must ? "" : SX.sw(x.on, `data-bo="itemOn" data-id="${x.id}"`)}`, false)).join("")).join("")
        + `<div class="bo-tip">แก้ปุ่ม = ปุ่มที่ต้องกดถึงจะติ๊กถูก ให้ตรงกับที่ตั้งไว้ในเซิร์ฟ · 2 ปุ่มเว้นวรรค เช่น C K</div>`
        + sec("เสียงและรางวัล") + R("tickVol", "เสียงติ๊กถูก", "0 = ปิดเสียง", `${c.tickVol}%`) + R("reward", "ให้เงินตอนทำครบ", "ซิกเกิ้ล · ครั้งเดียวต่อตัวละคร · 0 = ไม่ให้", c.reward);
    },
    train() {
      const c = X.cfg, h = (n) => `${String(n).padStart(2, "0")}:00`;
      return sec("รถไฟมาตอนไหน") + SX.row("", "", "ตอนนี้", "", `<span class="v">${esc(X.trainText)}</span>`, false) + sw("trainAlways", "จอดตลอดเวลา", "เปิด = ไม่ใช้เวลาข้างล่าง")
        + (c.trainAlways ? "" : R("trainFrom", "มาถึง", "เวลาในเกม", h(c.trainFrom)) + R("trainTo", "ออกไป", "เวลาในเกม", h(c.trainTo)))
        + sec("เสียงและตำแหน่ง") + sw("trainMute", "ปิดเสียงรถไฟ", "ทั้งเซิร์ฟ") + R("trainShift", "เลื่อนขบวน", "เมตร · บวก = ไปข้างหน้า · ลบ = ถอยหลัง", `${c.trainShift} ม.`);
    },
    who() {
      const ST = { dock: "รอเรือ", ride: "อยู่บนเรือ" }, PG = ["", "หน้า 1", "หน้า 2", "ทำครบแล้ว"];
      return X.players.map((p) => SX.row("", "", esc(p.name), [p.isNew ? ST[p.stage] || "เด็กใหม่" : "เคยมาแล้ว", PG[p.page]].filter(Boolean).join(" · "), `<button class="btn sm" data-bo="reset" data-id="${esc(p.id)}">เริ่มใหม่</button>`, false)).join("") || `<div class="empty">ไม่มีผู้เล่น</div>`;
    },
  };
  function render() {
    if (!X) return `<div class="empty">กำลังโหลด…</div>`;
    return `<div class="bo">${X.missing.length ? `<div class="bo-warn">ยังขาด: ${X.missing.map(esc).join(" · ")} · ตั้งครบแล้วระบบเริ่มเอง</div>` : ""}
      ${sw("on", "เปิดระบบรับเด็กใหม่", X.ready ? "ทำงานอยู่" : X.cfg.on ? "รอตั้งจุดให้ครบ" : "ปิดอยู่")}${sw("train", "รถไฟด่วนฮอกวอตส์จอดที่ชานชาลา", esc(X.trainText))}${sw("night", "ท้องฟ้ากลางคืนบนเรือ", "เห็นเฉพาะคนบนเรือ")}
      ${chips(...TABS.map(([k, n]) => chip("tab", n, k === tab ? "on" : "", `data-t="${k}"`)))}${PAGE[tab]()}
      <div class="sec h">สิทธิ์อยู่ที่ 👑 จัดการยศ › หัวข้อ "เรือเด็กใหม่" · v${esc(X.version)}</div></div>`;
  }
  const itemOf = (id) => X.list.flatMap((g) => g.items).find((x) => x.id === id);
  const ask = (title, text, cur, fn, max = 60) => SX.askText(title, text, String(cur), (v) => fn(v.trim()), { value: String(cur), max, ok: "บันทึก" });
  function edit(k) {
    const c = X.cfg, pick = (t, l, cur) => SX.pickList(t, l.map(([id, n]) => [id, n, ""]), cur, (v) => { act("set", { [k]: v }); });
    if (k === "boat") return pick("แบบเรือ", X.boats, c.boat);
    if (k === "fly") return pick("แบบหิ่งห้อย", X.flies, c.fly);
    if (k === "pose") return pick("ท่านั่ง", X.poses, c.pose);
    const T = { boatSpeed: ["ความเร็วเรือ", "100–1500 ซม. ต่อวินาที"], tickVol: ["เสียงติ๊กถูก", "0–100 %"], reward: ["ให้เงินตอนทำครบ", "0–100000 ซิกเกิ้ล"], trainFrom: ["รถไฟมาถึง", "ชั่วโมงในเกม 0–23"], trainTo: ["รถไฟออกไป", "ชั่วโมงในเกม 0–23"], trainShift: ["เลื่อนขบวน", "-300 ถึง 300 เมตร"], title: ["บรรทัดใหญ่", "ไม่เกิน 30 ตัว"], sub: ["บรรทัดเล็ก", "ไม่เกิน 60 ตัว"] }[k];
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
    else if (a === "rec") { const go = () => { act("rec", { list: d.l }); }; if (d.l === "route" ? X.route.length : X.walks[d.l]) SX.askText("บันทึกเส้นทางใหม่", "กดจบแล้วจะแทนที่เส้นทางเดิม เริ่มเลยไหม", null, go, { ok: "เริ่ม" }); else go(); }
    else if (a === "add" || a === "undo") act(a, { list: d.l });
    else if (a === "clear") SX.askText("ล้างจุดทั้งหมด", "ต้องปักใหม่ทั้งหมด ล้างเลยไหม", null, () => { act("clear", { list: d.l }); }, { ok: "ล้าง", danger: true });
    else if (a === "walkClear") SX.askText("ลบทางหิ่งห้อย", "ลบแล้วจะกลับไปใช้แสงของเกม ลบเลยไหม", null, () => { act("walkClear", { list: d.l }); }, { ok: "ลบ", danger: true });
    else if (a === "drag") act("drag", { tab: d.t });
    else if (a === "seats") act("seats", { n: Number(d.n) });
    else if (a === "goto") act("goto", { to: d.to });
    else if (a === "auto") act(d.k, { auto: true });
    else if (a === "testTrail") act("testTrail", { to: d.to });
    else if (a === "preview") act("preview", { what: d.n });
    else if (a === "reset") act("reset", { id: d.id });
    else if (a === "itemOn") act("item", { id: d.id, on: !itemOf(d.id).on });
    else if (a === "itemText") ask("ข้อความในรายการ", "ไม่เกิน 40 ตัว · เว้นว่าง = ข้อความเดิม", itemOf(d.id).text, (v) => { act("item", { id: d.id, text: v }); }, 40);
    else if (a === "itemKey") ask("ปุ่มที่ต้องกด", "เช่น F5 หรือ C K · เว้นว่าง = ปุ่มเดิม", itemOf(d.id).key, (v) => { act("item", { id: d.id, key: v }); }, 12);
    else act(a);      // ปุ่มที่ไม่มีค่า: stand pier dock sample fwd lanternOn land target shop titleHere testRide stop recStop recCancel
    return true;
  }
  SX.registerPage(ID, { render, click, data(d) { X = d; return true; } });
})();
