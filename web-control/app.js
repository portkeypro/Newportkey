"use strict";
const $ = (id) => document.getElementById(id);
const HOUSES = { Gryffindor: "🦁 กริฟฟินดอร์", Slytherin: "🐍 สลิธีริน", Ravenclaw: "🦅 เรเวนคลอ", Hufflepuff: "🦡 ฮัฟเฟิลพัฟ", "": "🎩 ยังไม่มีบ้าน" };
const WHAT = { login: "เข้าเว็บ", restart: "รีเซิร์ฟ", stop: "ปิดเซิร์ฟ", start: "เปิดเซิร์ฟ", update: "อัปสคริปต์ทั้งหมด", password: "ตั้งรหัสผ่าน", cancel: "ยกเลิกรี / ปิดเซิร์ฟ", "auto:restart": "รีเซิร์ฟจากในเกมหรือตามเวลา", "auto:schedule": "รีเซิร์ฟตามเวลา", "auto:crash": "เซิร์ฟเด้ง", db: "Update Database ทันที", "db:cancel": "ยกเลิก Update Database" };
const WHY = {
  code: "เลขไม่ถูกต้องหรือหมดอายุ พิมพ์ /webcode ในเกมเพื่อขอใหม่", slow: "ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่", rights: "ยศของคุณไม่มีสิทธิ์ทำสิ่งนี้",
  why: "ใส่เหตุผลก่อน", gone: "ผู้เล่นคนนี้ออกจากเซิร์ฟแล้ว ข้อมูลที่เห็นเป็นของก่อนออก",
  plan: "มีคนสั่งรีหรือปิดเซิร์ฟไว้แล้ว ถ้าจะเปลี่ยนให้กดยกเลิกก่อน",
  state: "ทำตอนนี้ไม่ได้ เซิร์ฟกำลังเปลี่ยนสถานะหรือปิดอยู่", net: "ต่อเว็บไม่ได้ กำลังลองใหม่",
  password: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง", user: "ชื่อผู้ใช้ต้องยาว 3-20 ตัว ใช้ตัวอักษร ตัวเลข _ . - และห้ามเป็นตัวเลขล้วน", weak: "รหัสผ่านต้องยาวอย่างน้อย 10 ตัว และห้ามมีชื่อผู้ใช้อยู่ข้างใน",
  taken: "มีคนใช้ชื่อผู้ใช้นี้แล้ว", old: "จะเปลี่ยนรหัสต้องเพิ่งเข้าเว็บไม่เกิน 10 นาที กดออกจากเว็บ แล้วเข้าใหม่ก่อน", save: "บันทึกไฟล์ไม่ได้ ลองใหม่อีกครั้ง", busy: "กำลังอัปเดตอยู่ รอสักครู่", what: "ไม่มีตัวที่ต้องโหลดแล้ว",
  link: "ลิงก์นี้ไม่ใช่ของ ArcaneMP คลิกขวาที่ชื่อไฟล์ .zip ในห้อง releases แล้วเลือก คัดลอกลิงก์", late: "เปลี่ยนไม่ทันแล้ว เซิร์ฟกำลังปิดหรือกำลังเปลี่ยนรุ่น", off: "ประกาศตอนนี้ไม่ได้ เซิร์ฟปิดอยู่หรือยังเปิดไม่เสร็จ", noone: "ประกาศตอนนี้ไม่ได้ ไม่มีผู้เล่นออนไลน์", empty: "ยังไม่ได้พิมพ์ข้อความ",
};
const LOG_MAX = 200000;
const row = (id, text, cls = "") => { $(id).textContent = text; $(id).className = cls; };   // ข้อความท้ายแถวในเมนู
// ข้อความผิดพลาดขึ้นในหน้าต่างที่เปิดอยู่ ไม่งั้นจะโดนหน้าต่างบัง
function say(t) { const w = [...document.querySelectorAll(".win[open] .wm")].pop(); for (const x of document.querySelectorAll(".wm")) if (x !== w) x.textContent = ""; (w || $("msg")).textContent = t; if (w) $("msg").textContent = ""; }
let last = null, pos = -1, timer = 0, busy = false, todo = null;

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
async function api(path, body) {
  let r, j = {};
  try { r = await fetch("/api/" + path, { method: body === undefined ? "GET" : "POST", headers: { "X-Pk": "1" }, body, signal: AbortSignal.timeout(15000) }); } catch { return { error: "net" }; }
  try { j = await r.json(); } catch { return { error: "net" }; }
  return j;
}
const store = { get: () => { try { return localStorage.getItem("pk-user") || ""; } catch { return ""; } }, set: (v) => { try { localStorage.setItem("pk-user", v); } catch { /* ไม่จำก็ได้ */ } } };
function mode(pw) {
  $("bypw").hidden = !pw; $("bycode").hidden = pw; $("sw").textContent = pw ? "ลืมรหัส หรือยังไม่มีรหัส: ใช้เลขจาก /webcode" : "มีรหัสผ่านแล้ว: เข้าด้วยรหัสผ่าน";
  if (pw && !$("pu").value) $("pu").value = store.get();
  (pw ? $("pu").value ? $("pp") : $("pu") : $("code")).focus();
}
function show(login) { $("in").hidden = !login; $("app").hidden = login; if (login) { pos = -1; last = null; $("l").textContent = ""; for (const d of document.querySelectorAll("dialog[open]")) d.close(); mode(!!store.get()); } }
const time = (ms) => { const d = new Date(ms), t = d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }); return d.toDateString() === new Date().toDateString() ? t : `${d.toLocaleDateString("th-TH", { day: "numeric", month: "short" })} ${t}`; };
const span = (s) => (s < 60 ? `${s} วินาที` : s < 3600 ? `${Math.floor(s / 60)} นาที` : `${Math.floor(s / 3600)} ชม. ${Math.floor((s % 3600) / 60)} นาที`);

function drawLog(log) {
  const box = $("l");
  if (!log) { if (pos < 0) box.textContent = "ยังไม่พบไฟล์ logs/hogwarts-mp.log ของเซิร์ฟ"; return; }
  if (!log.fresh && !log.text) { pos = log.pos; return; }
  const bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40 || pos < 0;
  let text = (log.fresh ? "" : box.textContent) + log.text;
  if (text.length > LOG_MAX) text = text.slice(text.indexOf("\n", text.length - LOG_MAX) + 1);
  box.textContent = text; pos = log.pos;
  if (bottom) box.scrollTop = box.scrollHeight;
}
let houseTab = "", drawn = "", online = null;
const houseName = (h) => (h ? HOUSES[h].replace(/^\S+ /, "") : HOUSES[h]), crest = (h) => { const m = el("img"); m.src = `/img/${h}.webp`; m.alt = ""; m.onerror = () => m.remove(); return m; };
function drawPlayers(live) {
  const key = JSON.stringify([live && live.players, !!(last && last.info)]); if (key === drawn) return; drawn = key;   // ข้อมูลเดิม ไม่วาดใหม่
  online = live && live.players.map((p) => ({ n: p.n, h: HOUSES[p.h] ? p.h : "", k: p.k })).sort((a, b) => a.n.localeCompare(b.n, "th", { numeric: true }));
  const focus = document.activeElement && document.activeElement.dataset.h, out = [];
  if (online) for (const h of Object.keys(HOUSES)) {
    const n = online.filter((p) => p.h === h).length; if (!h && !n) continue;   // 4 บ้านขึ้นเสมอ กลุ่มไม่มีบ้านขึ้นเฉพาะตอนมีคน
    const btn = el("button", null, "ho"); btn.dataset.h = h; if (h) btn.append(crest(h));
    btn.append(el("span", houseName(h)), el("b", `${n} คน`)); btn.setAttribute("aria-haspopup", "dialog");
    btn.onclick = () => { houseTab = h || "none"; $("wq").value = ""; openWin("wp"); drawPeople(); $("wl").scrollTop = 0; }; out.push(btn);
  }
  $("ps").replaceChildren(...(out.length ? out : [el("span", "ยังไม่มีข้อมูลผู้เล่น", "hint")]));
  if (focus != null) { const b = out.find((x) => x.dataset.h === focus); if (b) b.focus(); }
  if ($("wp").open) drawPeople();
}
function drawPeople() {
  const all = online || [], q = $("wq").value.trim().toLowerCase(), hit = (p) => !q || p.n.toLowerCase().includes(q), inTab = (p, t) => t === "all" || p.h === (t === "none" ? "" : t);
  $("wt").replaceChildren(...["all", ...Object.keys(HOUSES).filter(Boolean), "none"].filter((t) => t !== "none" || houseTab === t || all.some((p) => !p.h)).map((t) => {
    const b = el("button"); if (HOUSES[t] && t) b.append(crest(t)); b.append(el("span", t === "all" ? "ทุกบ้าน" : houseName(t === "none" ? "" : t)), el("b", all.filter((p) => inTab(p, t) && hit(p)).length));
    b.setAttribute("aria-pressed", houseTab === t); b.onclick = () => { houseTab = t; drawPeople(); $("wl").scrollTop = 0; [...$("wt").children].find((x) => x.getAttribute("aria-pressed") === "true").focus(); }; return b; }));
  const rows = all.filter((p) => inTab(p, houseTab) && hit(p));
  $("wl").replaceChildren(...(rows.length ? rows.map((p) => { const open = p.k && last && last.info, r = el(open ? "button" : "div"); if (open) { r.setAttribute("aria-haspopup", "dialog"); r.onclick = () => openInfo(p); } if (houseTab === "all" && p.h) r.append(crest(p.h)); r.append(el("span", p.n)); return r; }) : [el("p", q ? "ไม่เจอชื่อนี้" : "ยังไม่มีคนออนไลน์", "hint")]));
}
$("wq").oninput = drawPeople;

const ver = ([, from, to, kind]) => (kind === "dep" ? "หยุดตามตัวที่โหลดใหม่ กำลังเปิดคืน" : kind === "disk" ? `${to} (ลงไฟล์ไว้ก่อนหน้า ยังไม่ได้โหลด)` : kind === "new" ? `${to} (ใหม่)` : from === to ? `${to} (เลขเดิม ไฟล์เปลี่ยน)` : `${from} → ${to}`);
const ICON = { find: "ยังไม่อัป", wait: "⚪ รอ", load: "🟡 กำลังโหลด", ok: "✅ ใช้งานได้แล้ว", bad: "❌ เปิดไม่ขึ้น" };
let upKey = "";
// pick = ตัวเปิดเซิร์ฟ 1.4.0+ (เช็กก่อนแล้วเลือกอัป) · รุ่นเก่ากว่ากดแล้วลงให้ทุกตัวเลย
function drawUpdate(d) {
  const u = d.update;
  $("ub").hidden = !u; if (!u && $("wu").open) $("wu").close();
  if (!u) return;
  const is = (...s) => u.pending.filter((p) => s.includes(p[4])).length, find = is("find"), bad = is("bad"), run = is("wait", "load"), on = d.state === "on";
  const can = !u.busy && (on || d.state === "off"), ready = (p) => can && (p[4] === "find" || (on && p[4] !== "ok"));
  $("ub").querySelector("b").textContent = $("wut").textContent = u.pick ? "เช็กอัปเดต" : "อัปเดตสคริปต์";
  $("us").hidden = !u.stale || u.busy;
  $("ut").className = u.error && !u.busy ? "bad" : "";
  $("ut").textContent = u.busy ? (u.checking || !run ? "กำลังเช็กของใหม่จาก GitHub" : is("load") ? `กำลังอัป เหลือ ${run} ตัว` : "กำลังลงไฟล์") : u.error ? `ไม่สำเร็จ เซิร์ฟยังใช้ของเดิม: ${u.error}`
    : u.failed.length ? `คัดลอกไม่สำเร็จ: ${u.failed.join(", ")} ลองอีกครั้ง`
      : bad ? `เปิดไม่ขึ้น ${bad} ตัว ตัวอื่นไม่กระทบ ดูสาเหตุข้างบน`
        : find ? `มีของใหม่ ${find} ตัว ยังไม่ได้ลงเซิร์ฟ`
          : run ? (on ? `ลงไฟล์แล้ว ${run} ตัว เหลือโหลดเข้าเซิร์ฟ` : "ลงไฟล์แล้ว เซิร์ฟจะใช้ของใหม่เองตอนเปิด")
            : u.pending.length ? "เสร็จแล้ว ถ้าแก้หน้าตาในเกม ผู้เล่นต้องออกแล้วเข้าใหม่" : u.at ? "ไม่มีของใหม่ เซิร์ฟเป็นรุ่นล่าสุดแล้ว" : "";
  row("un", u.busy ? $("ut").textContent : u.stale ? "ต้องปิดแล้วเปิด start-server.bat ใหม่" : u.error || u.failed.length ? "ครั้งล่าสุดไม่สำเร็จ" : bad ? `เปิดไม่ขึ้น ${bad} ตัว` : find ? `มีของใหม่ ${find} ตัว` : run ? `รอโหลด ${run} ตัว` : u.at ? "เป็นรุ่นล่าสุดแล้ว" : "ดูว่ามีสคริปต์ใหม่ไหม",
    !u.busy && (u.error || u.failed.length || bad) ? "bad" : u.busy || u.stale || find || run ? "new" : "");
  $("ua").hidden = u.pending.filter(ready).length < 2;
  const key = JSON.stringify([u.pending, can, on]);
  if (key === upKey) return;   // ไม่วาดปุ่มใหม่ทุก 1.5 วินาที (กดไม่ติด)
  upKey = key;
  $("ul").replaceChildren(...u.pending.map((p) => { const r = el("div", null, "r"), name = el("span", `${p[0]}  ${ver(p)}`), st = p[4];
    if (p[6]) name.append(el("small", p[6]));
    if (st === "bad") name.append(el("small", p[5] || "ไม่เห็นข้อความว่าเริ่มทำงาน ดูในหน้าจอเซิร์ฟ", "bad"));
    if (st === "find" && p[5]) name.append(el("small", `หยุดตามตัวที่เพิ่งอัป แล้วรุ่นเดิมเปิดคืนไม่ขึ้น กด "อัป" เพื่อลองรุ่นใหม่${p[5] === "?" ? "" : `: ${p[5]}`}`, "bad"));
    if (!ready(p)) { r.append(name, el("span", st === "wait" && !u.busy && !on ? "⚪ รอเปิดเซิร์ฟ" : ICON[st])); return r; }
    const b = el("button", st === "bad" ? "❌ ลองใหม่" : "อัป"); b.setAttribute("aria-label", `อัป ${p[0]}`); b.onclick = () => send("apply", p[0]); r.append(name, b); return r;
  }));
}
// "restart 5: เหตุผล" → "รีเซิร์ฟ ในอีก 5 นาที" (เหตุผลแยกบรรทัด)
const whyOf = (w) => (/^(?:restart|stop)(?: \d+)?: (.+)$/.exec(w) || [])[1];
const did = (w) => {
  const x = /^(?:db (\d{13})|db:(ok|bad|back) (.+)|announce: (.*))$/.exec(w);
  if (x) return x[1] ? `ตั้งเวลา Update Database ${time(Number(x[1]))} น.` : x[2] ? `${{ ok: "อัปตัวเซิร์ฟสำเร็จ เป็นรุ่น", bad: "อัปไม่สำเร็จ ใส่รุ่นเดิมคืนแทนรุ่น", back: "ย้อนตัวเซิร์ฟกลับเป็นรุ่น" }[x[2]]} ${x[3]}` : `ประกาศ "${x[4]}"`;
  const m = /^(restart|stop)(?: (\d+))?(?:: (.*))?$/.exec(w); return m ? `${WHAT[m[1]]}${m[2] ? ` ในอีก ${m[2]} นาที` : ""}` : WHAT[w] || w.replace(/^> /, "").replace(/^update /, "อัป ");
};
// แผนรี / ปิดที่นับถอยหลังอยู่ (สั่งจากเว็บหรือในเกมก็ได้)
let planEnd = 0, netBad = false;
function drawPlan() {
  const p = last && last.live && last.live.plan; if (!p || last.state !== "on") return;
  const s = Math.max(0, Math.ceil((planEnd - Date.now()) / 1000));
  $("s").textContent = `🟡 จะ${p.kind === "stop" ? "ปิด" : "รี"}ในอีก ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
setInterval(drawPlan, 500);
function draw(d) {
  const { live } = d, plan = d.state === "on" && live && live.plan, booting = d.state === "on" && !live && d.up < 120;
  $("me").textContent = `เข้าเว็บเป็น ${d.name}`;
  $("s").textContent = booting ? "🟡 กำลังเปิด" : { on: "🟢 ออนไลน์", pending: "🟡 กำลังจะรีหรือปิด", stopping: "🟡 กำลังปิด", off: "🔴 ปิดอยู่" }[d.state] || d.state;
  $("n").textContent = live ? `${live.players.length} / ${live.max}` : "-";
  $("u").textContent = d.state === "off" ? "-" : span(d.up);
  $("nx").textContent = live && live.next ? `${live.next} น.` : "-";
  $("re").hidden = $("on").hidden = $("off").hidden = !d.power; $("pb").textContent = d.login ? "เปลี่ยนรหัสผ่าน" : "ตั้งรหัสผ่าน"; drawUpdate(d); $("f").hidden = !d.cmd;
  if (plan) { const end = Date.now() + plan.left * 1000; if (!planEnd || Math.abs(end - planEnd) > 4000) planEnd = end; drawPlan(); } else planEnd = 0;
  $("ca").hidden = !d.power || !(plan || d.state === "pending"); $("ca").textContent = plan ? `ยกเลิกการ${plan.kind === "stop" ? "ปิด" : "รี"}เซิร์ฟ` : "ยกเลิก";
  $("re").disabled = $("off").disabled = d.state !== "on" || !!plan; $("on").disabled = d.state !== "off" || !!(d.base && ["swap", "start"].includes(d.base.step));
  drawBase(d); $("vw").hidden = d.ver === undefined; $("v").textContent = d.ver || "-"; $("ao").hidden = !d.ann; if ($("an").open) label();
  $("send").disabled = d.state !== "on" && d.state !== "pending";
  const [a] = d.audit; row("hn", a ? `${did(a[2])} · ${a[1] || "อัตโนมัติ"} ${time(a[0])}` : "ยังไม่มีประวัติ");
  $("co").hidden = !d.chat; row("cn", (d.chat && d.chat.last) || "ดูว่าใครพิมพ์อะไรในเกม"); if (!d.chat && $("wc").open) $("wc").close();
  drawHealth(d); $("cb").hidden = !d.cmds;
  $("wv").textContent = d.web ? `เวอร์ชัน ${d.web}` : ""; if (!d.info && $("wi").open) $("wi").close();
  row("as", d.state !== "on" || !live ? "เซิร์ฟปิดอยู่" : live.players.length ? `ส่งถึงผู้เล่น ${live.players.length} คน` : "ไม่มีผู้เล่นออนไลน์");
  $("h").replaceChildren(...d.audit.map(([t, who, what]) => { const r = el("div", null, "r"), w = el("span", did(what), "w"), y = whyOf(what); if (y) w.append(el("small", `เหตุผล: ${y}`)); r.append(el("span", time(t), "t"), w, el("span", who || "อัตโนมัติ")); return r; }));
  $("tl").replaceChildren(...d.audit.slice(0, 5).map(([t, who, what]) => { const r = el("div"), y = whyOf(what); r.append(el("span", `${who || "อัตโนมัติ"} ${did(what)}`), el("small", time(t) + (y ? ` · เหตุผล: ${y}` : ""))); return r; }));
  drawPlayers(live); drawLog(d.log);
}
async function poll() {
  clearTimeout(timer);
  if (busy) return;
  busy = true;
  const all = $("all").checked, d = await api(`state?all=${all ? 1 : 0}${pos >= 0 ? `&pos=${pos}` : ""}`);
  busy = false;
  if (all !== $("all").checked) { pos = -1; poll(); return; }   // เพิ่งสลับ debug: ขอใหม่ทั้งหน้าจอ
  if (d.error === "login") { show(true); return; }
  if (d.error === "rights") { show(true); $("lm").textContent = "ยศของคุณไม่มีสิทธิ์เข้าเว็บแล้ว"; return; }
  if (d.error) { netBad = true; say(WHY[d.error] || d.error); }
  else { if (netBad) { netBad = false; say(""); } if (!last) show(false); last = d; draw(d); }
  timer = setTimeout(poll, document.hidden ? 15000 : 1500);
}

// ---- Update Database: อัปตัวเซิร์ฟ ArcaneMP (ไม่ใช่ข้อมูลผู้เล่น) ----
const STEP = { load: 0, check: 1, wait: 2, swap: 3, start: 4 }, NOTES = "https://arcane.mp/changelog";
let baseDone = -1, baseKey = "", baseEnd = 0, when = 0;
const clock = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const people = () => (last && last.live ? last.live.players.length : 0);
function whyBase(b) {
  const [k, ...x] = b.error.split(" "), rest = x.join(" ");
  if (b.step === "bad") return `รุ่น ${b.to} เปิดไม่ขึ้น: ${k === "exit" ? `ตัวเซิร์ฟปิดเองหลังเปิด ${x[1]} วินาที (รหัส ${x[0]})` : k === "silent" ? "เซิร์ฟเปิดแล้วแต่สคริปต์ไม่ทำงาน" : "Windows เปิดไฟล์ไม่ได้"} ดูรายละเอียดในหน้าจอเซิร์ฟ`;
  return { disk: "พื้นที่ในเครื่องเซิร์ฟเหลือไม่ถึง 1.2 GB ลบไฟล์ที่ไม่ใช้ก่อน", load: `โหลดไฟล์ไม่สำเร็จ ลองใหม่หรือคัดลอกลิงก์อีกครั้ง (${rest})`, zip: "ไฟล์ที่โหลดมาไม่ครบ หรือไม่ใช่ไฟล์ของ ArcaneMP", sign: "ไฟล์ตัวเซิร์ฟไม่มีลายเซ็นที่ถูกต้อง จึงไม่ใช้", same: "ไฟล์นี้เป็นรุ่นเดียวกับที่เซิร์ฟใช้อยู่แล้ว",
    cancelled: "มีคนยกเลิกการรีเซิร์ฟ จึงหยุดอัปแล้ว", status: "ในเกมไม่รับคำสั่งนับถอยหลัง อัปสคริปต์ Portkey_Status เป็น 1.7.0 ขึ้นไปก่อน", swap: `เปลี่ยนไฟล์ไม่ได้ (${rest})`, unpack: `แตกไฟล์ไม่ได้ (${rest})` }[k] || b.error;
}
function drawBase(d) {
  const b = d.base; $("bb").hidden = !b;
  const busy = !!b && b.step in STEP, end = !!b && !busy && b.step !== "" && baseDone !== b.job;
  if (!b) { if ($("wb").open) $("wb").close(); return; }
  const at = STEP[b.step], back = b.isBack, waiting = b.step === "wait", target = b.to || (b.latest !== d.ver && b.latest) || "รุ่นใหม่";
  const t = Date.now() + b.left * 1000; if (!baseEnd || Math.abs(t - baseEnd) > 4000) baseEnd = t;
  const timed = busy && at <= 2 && b.left > 0;
  $("bf").hidden = busy || (end && b.step !== "error");
  $("bt").textContent = timed ? `จะอัปเป็น ${target} เวลา ${clock(baseEnd)} น.` : busy ? `${back ? "กำลังย้อนกลับเป็น" : "กำลังอัปเป็น"} ${target}` : end ? { ok: `${back ? "ย้อนกลับเป็น" : "อัปเป็น"} ${b.to} แล้ว`, bad: `อัปไม่สำเร็จ ใส่รุ่น ${d.ver} คืนให้แล้ว`, error: "อัปไม่สำเร็จ เซิร์ฟยังใช้รุ่นเดิม" }[b.step]
    : !b.latest || !d.ver ? "Update Database" : b.latest === d.ver ? "ตัวเซิร์ฟเป็นรุ่นล่าสุดแล้ว" : `ArcaneMP มีรุ่นใหม่ ${b.latest}`;
  row("bn", busy || end ? $("bt").textContent : b.latest && d.ver && b.latest !== d.ver ? `มีรุ่นใหม่ ${b.latest}` : d.ver ? `ใช้รุ่น ${d.ver} อยู่` : "อัปตัวเซิร์ฟ ArcaneMP", end && b.step !== "ok" ? "bad" : busy || end || (b.latest && d.ver && b.latest !== d.ver) ? "new" : "");
  if (!timed) $("bs").textContent = busy ? (at < 3 ? "ผู้เล่นยังเล่นได้ตามปกติ" : "อย่าปิดหน้าต่างเซิร์ฟบนเครื่องเช่า") : end && b.step === "ok" ? "เซิร์ฟเปิดขึ้นและสคริปต์ทำงานแล้ว" : end && b.step === "bad" ? "เซิร์ฟกลับมาใช้รุ่นเดิม ข้อมูลผู้เล่นไม่ถูกย้อน" : `เซิร์ฟใช้ ${d.ver || "รุ่นที่อ่านเลขไม่ได้"} อยู่ · ปุ่มนี้เปลี่ยนแค่ตัวเซิร์ฟ ArcaneMP ไม่แตะสคริปต์และข้อมูลผู้เล่น`;
  drawBaseTime();
  $("be").textContent = end && b.error ? whyBase(b) : "";
  $("bp").hidden = b.step !== "load"; if (b.size) $("bp").firstElementChild.style.width = `${(b.got / b.size) * 100}%`;
  const mb = (n) => Math.round(n / 1048576), left = d.live && d.live.plan ? d.live.plan.left : 0;
  const note = b.step === "load" ? (b.size ? `${mb(b.got)} / ${mb(b.size)} MB` : "") : waiting && !timed && left ? `อีก ${left} วินาที` : "";
  const steps = busy ? ["โหลดไฟล์จาก ArcaneMP", "แตกไฟล์และตรวจว่าครบ", timed ? "รอถึงเวลา เตือนผู้เล่นก่อนปิด 15, 10, 5 และ 2 นาที" : "เตือนผู้เล่น แล้วปิดเซิร์ฟ", `สำรองของเดิม แล้วเปลี่ยนเป็น ${target}`, "เปิดเซิร์ฟและเช็กว่าขึ้นจริง"] : [];
  $("bl").replaceChildren(...steps.slice(back ? 2 : 0).map((x, n) => { const i = back ? n + 2 : n, r = el("li", null, i > at ? "w" : ""); r.append(el("span", `${i < at ? "✅" : i === at ? "🟡" : "⚪"} ${x}`), el("b", i === at ? note : "")); return r; }));
  $("ll").textContent = `วางลิงก์ ArcaneMP-${b.latest && b.latest !== d.ver ? b.latest : "…"}.zip จากห้อง releases ใน Discord`;
  const key = JSON.stringify([b.job, b.step, timed, b.back, busy, end, d.state]); if (key === baseKey) return;   // ไม่วาดปุ่มใหม่ทุกรอบ (กดไม่ติด)
  baseKey = key;
  const bt = (x, fn, cls) => { const e = el("button", x, cls); e.type = "button"; e.onclick = fn; return e; }, out = [];
  if (busy && at <= 2 && d.state !== "stopping") {
    out.push(bt("ยกเลิก", () => send("base", "cancel")));
    if (!back) { out.push(bt("เปลี่ยนเวลา", () => pickTime((s) => send("base", `time\n${s}`)))); if (timed) out.push(bt("อัปทันที", () => ask(nowText(target), () => send("base", "time\n0")), "p")); }
  } else if (!busy) {
    if (!end && b.latest && b.latest !== d.ver) { const a = el("a", "ดูว่ารุ่นใหม่แก้อะไร (ภาษาอังกฤษ)"), p = el("p", null, "sub"); a.href = NOTES; a.target = "_blank"; a.rel = "noopener noreferrer"; p.append(a); out.push(p); }
    if (b.back) out.push(bt(`ย้อนกลับเป็น ${b.back}`, () => ask(`ย้อนกลับเป็น ${b.back}? เซิร์ฟจะปิดแล้วเปิดใหม่ ผู้เล่นที่เกมเป็นรุ่นใหม่อาจเข้าไม่ได้ ข้อมูลผู้เล่นไม่ถูกย้อน`, () => send("base", "back"))));
    }
  out.push(bt("ปิด", () => $("wb").close()));
  $("bk").replaceChildren(...out);
}
function drawBaseTime() {
  const b = last && last.base; if (!b || !(b.step === "load" || b.step === "check" || b.step === "wait") || !b.left) return;
  const s = Math.max(0, Math.round((baseEnd - Date.now()) / 1000)), z = (x) => String(x).padStart(2, "0");
  $("bs").textContent = `ปิดเซิร์ฟในอีก ${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${z(Math.floor((s % 3600) / 60))}:${z(s % 60)} · ผู้เล่นยังเล่นได้ตามปกติ · ปิดหน้าเว็บไปได้เลย`;
}
setInterval(drawBaseTime, 500);
const nowText = (v) => `อัปเป็น ${v} ทันที? โหลดไฟล์เสร็จแล้ว${people() ? `ผู้เล่น ${people()} คนจะเห็นนับถอยหลัง 10 วินาทีก่อนหลุดจากเกม` : "เซิร์ฟจะปิดแล้วเปิดใหม่ ตอนนี้ไม่มีผู้เล่นออนไลน์"}`;
const linkOk = () => { const v = $("lk").value.trim(), ok = /^https:\/\/api\.mafiahub\.dev\/mods\/[0-9a-f-]{36}\/builds\/[0-9a-f-]{36}\/download$/.test(v); $("le").textContent = ok ? "" : v ? WHY.link : "วางลิงก์ก่อน"; return ok; };
async function goBase(sec) { const r = await api("base", `go\n${$("lk").value.trim()}\n${sec}`); $("le").textContent = r.error ? WHY[r.error] || r.error : ""; if (!r.error) { $("lk").value = ""; $("msg").textContent = ""; } poll(); }
$("fb").onclick = () => window.open("/finder.html", "_blank", "noopener");      // ใช้ login เดียวกัน
$("bb").onclick = () => { baseKey = ""; openWin("wb"); draw(last); };
$("wb").onclose = () => { if (last && last.base && !(last.base.step in STEP)) baseDone = last.base.job; if (last) draw(last); };
$("lk").oninput = () => { $("le").textContent = ""; };
$("bf").onsubmit = (e) => { e.preventDefault(); if (linkOk()) ask(nowText((last.base.latest !== last.ver && last.base.latest) || "รุ่นใหม่"), () => goBase(0)); };
$("bm").onclick = () => { if (linkOk()) pickTime(goBase); };
let timeFn = null;
function showTime() { const m = Math.max(1, Math.round((when - Date.now()) / 6e4)); $("tp").textContent = `จะปิดเซิร์ฟเวลา ${clock(when)} น. (อีก ${span(m * 60).replace(" 0 นาที", "")}) แล้วเปิดกลับมาเป็นรุ่นใหม่`; }
function quick(m) { for (const b of document.querySelectorAll("#tq button")) b.setAttribute("aria-pressed", Number(b.dataset.m) === m); if (m) { when = Date.now() + m * 6e4; $("ti").value = clock(when); } showTime(); }
function pickTime(fn) { timeFn = fn; quick(15); $("td").showModal(); }
for (const b of document.querySelectorAll("#tq button")) b.onclick = () => quick(Number(b.dataset.m));
$("ti").oninput = () => { const [h, m] = $("ti").value.split(":").map(Number); if (Number.isNaN(m) || m === undefined) return; const d = new Date(); d.setHours(h, m, 0, 0); if (d <= Date.now()) d.setDate(d.getDate() + 1); when = Number(d); quick(0); };
$("tn").onclick = () => $("td").close();
$("ty").onclick = () => { $("td").close(); timeFn(Math.max(1, Math.min(86400, Math.round((when - Date.now()) / 1000)))); };

// ---- ประกาศ: ใช้หน้าพิมพ์และริบบิ้นชุดเดียวกับเมนูในเกม (sixski-admin/ui/announce.js เรียก RENDER S toast renderAll emit) ----
const RENDER = { announce: () => '<p class="hint">โหลดหน้าประกาศไม่ได้ รีเฟรชหน้าเว็บแล้วลองใหม่</p>' }, S = { page: "announce" };
let annLoad = null;
function toast(t) { $("am").textContent = t; }
function renderAll() { $("ar").innerHTML = RENDER.announce(); setTimeout(label, 30); }
function label() {
  const go = document.querySelector("#an .ft .p"); if (!go) return;
  const n = people(), why = !last || last.state !== "on" || !last.live ? WHY.off : n ? "" : WHY.noone, text = `ส่งให้ ${n} คน`; if (go.textContent !== text) go.textContent = text;
  go.disabled = !!why || !$("tx").textContent.trim();
  if (why || $("am").dataset.why) { $("am").textContent = why; $("am").dataset.why = why ? "1" : ""; }
  if (!$("ac")) { go.previousElementSibling.hidden = true;   // "ลองดูในเกม" ใช้ได้เฉพาะในเกม
    const c = el("button", "ปิด", "btn"); c.type = "button"; c.id = "ac"; c.onclick = () => $("an").close(); go.before(c); }
}
async function emit(type, d) {
  if (type !== "announce") return;
  const keep = [...$("tx").childNodes], r = await api("announce", `${JSON.stringify(d.st)}\n${d.text}`);   // หน้าพิมพ์ล้างช่องทันทีที่กดส่ง
  if (r.error) { $("tx").replaceChildren(...keep); $("tx").dispatchEvent(new Event("input")); toast(WHY[r.error] || r.error); return; }
  $("an").close(); $("msg").textContent = "ส่งประกาศแล้ว จะขึ้นบนจอผู้เล่นและในแชทภายในไม่กี่วินาที"; poll();
}
$("ao").onclick = async () => {
  $("am").textContent = $("am").dataset.why = $("msg").textContent = ""; $("an").showModal();
  if (!annLoad) annLoad = new Promise((ok) => { const c = el("link"), s = el("script"); c.rel = "stylesheet"; c.href = "/announce.css"; s.src = "/announce.js"; s.onload = ok; s.onerror = () => { annLoad = null; ok(); }; document.head.append(c, s); });
  await annLoad; renderAll(); setTimeout(() => { if ($("tx")) $("tx").focus(); }, 80);
};
document.addEventListener("input", (e) => { if (e.target.id === "tx") label(); });

document.addEventListener("visibilitychange", () => { if (!document.hidden && last) poll(); });

$("lf").onsubmit = async (e) => {
  e.preventDefault();
  const code = $("code").value.replace(/\D/g, "");
  if (code.length !== 6) { $("lm").textContent = "ใส่เลขให้ครบ 6 หลัก"; return; }
  const r = await api("login", code);
  $("code").value = "";
  $("lm").textContent = r.error ? WHY[r.error] || r.error : "";
  if (!r.error) poll();
};
$("pf").onsubmit = async (e) => {
  e.preventDefault();
  const user = $("pu").value.trim(), pass = $("pp").value;
  if (!user || !pass) { $("lm").textContent = "ใส่ชื่อผู้ใช้และรหัสผ่าน"; return; }
  $("lm").textContent = "กำลังตรวจรหัส";
  const r = await api("login", `${user}\n${pass}`);
  $("pp").value = "";
  $("lm").textContent = r.error ? WHY[r.error] || r.error : "";
  if (!r.error) { store.set(user); poll(); }
};
$("sw").onclick = () => { $("lm").textContent = ""; mode($("bypw").hidden); };
$("all").onchange = () => { pos = -1; poll(); };
$("pb").onclick = () => { $("nu").value = (last && last.login) || ""; $("np").value = $("nq").value = $("pm").textContent = ""; $("pd").showModal(); };
$("pn").onclick = () => $("pd").close();
$("ps2").onsubmit = async (e) => {
  e.preventDefault();
  const user = $("nu").value.trim(), pass = $("np").value;
  if (pass !== $("nq").value) { $("pm").textContent = "รหัสผ่าน 2 ช่องไม่ตรงกัน"; return; }
  const r = await api("password", `${user}\n${pass}`);
  $("pm").textContent = r.error ? WHY[r.error] || r.error : "";
  if (r.error) return;
  store.set(user); $("np").value = $("nq").value = ""; $("pd").close(); $("msg").textContent = `ตั้งรหัสผ่านแล้ว ครั้งหน้าเข้าด้วยชื่อ ${user} ได้เลย`; poll();
};
const openWin = (id) => { say(""); $(id).showModal(); };
for (const b of document.querySelectorAll("[data-close]")) b.onclick = () => b.closest("dialog").close();
// ---- ข้อมูลผู้เล่น (สิทธิ์ i) ----
let info = null, infoTimer = 0;   // { k, n, h, p: ข้อมูลล่าสุด, ip: กดแสดงแล้ว }
const NONE = "ไม่มีข้อมูล", money = (n) => Number(n).toLocaleString("en-US");
// ชื่อช่อง, ค่า, ปุ่ม (ไม่ใส่ = คัดลอก, null = ไม่มีปุ่ม)
const INFO = [
  ["เลขบัญชีเกม", (p) => p.acc], ["ตัวละคร", (p) => p.char && `${p.char.name}${p.char.id ? ` (เลข ${p.char.id})` : ""}`],
  ["เงินในเกม", (p) => p.cash && p.cash.map(([n, unit]) => `${money(n)} ${unit}`).join(" · "), null],
  ["ชื่อ Discord", (p) => p.discord], ["เลข Discord", (p) => p.discordId],
  ["ชื่อ Steam", (p, r) => p.steam && (r.steam || (r.wait ? "กำลังดึงชื่อ..." : "ดึงชื่อไม่ได้ กดเปิดโปรไฟล์ดูแทน")), ["เปิดโปรไฟล์", () => window.open(`https://steamcommunity.com/profiles/${info.p.steam}`, "_blank", "noopener,noreferrer")]],
  ["เลข Steam", (p) => p.steam], ["เลข Epic", (p) => p.epic],
  ["เลข IP", (p) => p.ip && (info.ip ? p.ip : "•••.•••.•••.•••"), ["แสดง", () => { info.ip = !info.ip; drawInfo(); }]],
  ["ประวัติเตือน", (p) => (p.warns ? `${p.warns} ครั้ง${p.warnAt ? ` ล่าสุด ${new Date(p.warnAt).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}` : ""}` : "ไม่เคยโดนเตือน"), null],
].map(([name, get, btn]) => {
  const row = el("div"), dd = el("dd"), b = btn === null ? null : el("button", btn ? btn[0] : "คัดลอก"); row.append(el("dt", name), dd); if (b) row.append(b);
  if (b) { b.setAttribute("aria-label", `${b.textContent} ${name}`); b.onclick = btn ? btn[1] : async () => { const ok = await copyText(dd.textContent); b.textContent = ok ? "คัดลอกแล้ว" : "คัดลอกไม่ได้"; setTimeout(() => { b.textContent = "คัดลอก"; }, 1500); }; }
  $("wd").append(row); return { name, get, dd, b };
});
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* เปิดเว็บแบบ http = ใช้วิธีเก่า */ }
  const t = el("textarea", text), back = document.activeElement; t.style.cssText = "position:fixed;opacity:0"; (back && back.closest("dialog") || document.body).append(t); t.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch { /* ไม่รองรับ */ }
  t.remove(); if (back) back.focus(); return ok;
}
function drawInfo() {
  const { p, r } = info;
  $("wn").textContent = info.n;
  $("ws").textContent = p ? [info.h ? houseName(info.h) : "ยังไม่มีบ้าน", p.rank || "ผู้เล่นทั่วไป", ...(p.since ? [`ออนไลน์มา ${span(Math.max(0, Math.round((Date.now() - p.since) / 1000)))}`] : [])].join(" · ") : "กำลังโหลด...";
  $("wd").hidden = !p; if (!p) return;
  for (const { name, get, dd, b } of INFO) {
    const v = get(p, r) || ""; if (dd.textContent !== (v || NONE)) dd.textContent = v || NONE;
    dd.classList.toggle("no", !v); if (b) b.hidden = !v; if (name === "เลข IP") b.textContent = info.ip ? "ซ่อน" : "แสดง";
  }
}
async function loadInfo() {
  clearTimeout(infoTimer); const at = info; if (!at || !$("wi").open) return;
  const r = await api("player", at.k); if (info !== at || !$("wi").open) return;
  if (r.error) { say(WHY[r.error] || r.error); if (!at.p) $("ws").textContent = ""; }
  else { say(""); at.p = r.p; at.r = r; drawInfo(); }
  infoTimer = setTimeout(loadInfo, r.wait ? 1000 : 3000);
}
function openInfo(p) { info = { k: p.k, n: p.n, h: p.h, p: null, r: null, ip: false }; $("wx").replaceChildren(...(p.h ? [crest(p.h)] : [])); openWin("wi"); drawInfo(); $("wi").scrollTop = 0; loadInfo(); }
$("wi").onclose = () => { clearTimeout(infoTimer); info = null; for (const { dd } of INFO) dd.textContent = ""; };   // ปิดแล้วไม่ทิ้งข้อมูลส่วนตัวไว้ในหน้า
// ---- ประวัติแชท ----
const CHAT = { say: ["พูด", "#ffffff"], me: ["ME", "#ffdd55"], do: ["DO", "#ff8a80"], ooc: ["OOC", "#d2cdc3"] };
let chat = [], chatMode = "", chatTimer = 0, chatStamp = "", chatMax = 300, chatMore = false, chatRun = 0;
const chatDay = (t) => new Date(t).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long" });
function drawChat() {
  const out = []; let day = "";
  if (chatMore && chatMax < 3000) { const b = el("button", "ดูเก่ากว่านี้"); b.onclick = () => { chatMax = Math.min(3000, chatMax * 3); freshChat(true); }; out.push(b); }
  else if (chatMore) out.push(el("p", "มีเก่ากว่านี้อีก พิมพ์ค้นหาเพื่อให้แคบลง", "hint"));
  for (const c of chat) {
    const d = chatDay(c.t); if (d !== day) { day = d; out.push(el("h3", d)); }
    const r = el("div", null, "cr"), who = el("b", c.n), text = el("p", c.x), tag = el("em", CHAT[c.m][0]);
    who.append(el("small", c.g)); tag.style.setProperty("--c", CHAT[c.m][1]); if (c.m !== "say") text.prepend(tag);
    r.append(el("time", clock(c.t)), who, el("i", `${c.r} ม. · ได้ยิน ${c.h} คน`), text); out.push(r);
  }
  $("cl").replaceChildren(...(chat.length ? out : [el("p", $("cq").value.trim() || chatMode ? "ไม่พบข้อความที่ค้นหา" : "ยังไม่มีใครพิมพ์แชท", "hint")]));
}
// ถามเฉพาะตอนมีข้อความใหม่ (stamp) · run กันคำตอบเก่าของคำค้นเดิมมาทับ
async function loadChat(keep) {
  clearTimeout(chatTimer); if (!$("wc").open) return;
  const run = chatRun, box = $("cl"), r = await api("chat", `${chatMax}\n${chatMode}\n${chatStamp}\n${$("cq").value.trim()}`);
  if (run !== chatRun || !$("wc").open) return;
  if (r.error) say(WHY[r.error] || r.error);
  else if (!r.same) {
    const end = !chatStamp || box.scrollHeight - box.scrollTop - box.clientHeight < 40, under = box.scrollHeight - box.scrollTop;
    chat = r.chat; chatMore = r.more; chatStamp = r.stamp; say(""); drawChat();
    box.scrollTop = keep === true ? box.scrollHeight - under : end ? box.scrollHeight : box.scrollTop;
  }
  chatTimer = setTimeout(loadChat, 3000);
}
function freshChat(keep) { chatRun++; chatStamp = ""; loadChat(keep); }
$("co").onclick = () => { openWin("wc"); chatMax = 300; freshChat(); };
$("cq").oninput = () => { clearTimeout(chatTimer); chatRun++; chatTimer = setTimeout(freshChat, 300); };
for (const b of document.querySelectorAll("#cm button")) b.onclick = () => { chatMode = b.dataset.c; for (const x of document.querySelectorAll("#cm button")) x.setAttribute("aria-pressed", x === b); freshChat(); };
// ---- สถานะเครื่อง ----
const GB = (mb, d = 1) => `${(mb / 1024).toFixed(d)} GB`, SVG = "http://www.w3.org/2000/svg", MIN = 60000;
let healthTimer = 0;
function drawHealth({ health: x, state }) {
  $("mh").hidden = !x; if (!x) { if ($("wz").open) $("wz").close(); return; }
  $("mc").textContent = state === "off" || x.cpu < 0 ? "-" : `CPU ${x.cpu}% · แรม ${GB(x.ram)}`;
}
const svg = (tag, a, text) => { const e = document.createElementNS(SVG, tag); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; };
const VW = 440, VT = 14, VB = 130, VL = 48, VR = 22;   // ขอบของกราฟ
const nice = (v, steps) => steps.find((s) => s >= v) || Math.ceil(v / 1000) * 1000;
/** กราฟ 1 ชั่วโมงล่าสุด: pts = [[เวลา, ค่า หรือ null]] · bars = แท่ง · อ่านค่าโดยชี้ แตะ หรือกดลูกศร */
function chart(box, pts, { max, unit, bars, name, now }) {
  const end = now, x = (t) => VL + (1 - (end - t) / (60 * MIN)) * (VW - VL - VR), y = (v) => VB - Math.min(1, v / max) * (VB - VT), g = svg("svg", { viewBox: `0 0 ${VW} 158`, role: "img", tabindex: 0 });
  for (const v of [0, max / 2, max]) g.append(svg("line", { x1: VL, x2: VW - VR, y1: y(v), y2: y(v), stroke: "#243256" }), svg("text", { x: VL - 8, y: y(v) + 4, "text-anchor": "end" }, v));
  for (const m of [60, 30, 0]) g.append(svg("text", { x: x(end - m * MIN), y: 152, "text-anchor": "middle" }, clock(end - m * MIN)));
  const has = pts.filter(([, v]) => v != null), last = has[has.length - 1];
  if (bars) for (const [t, v] of has) { if (v) g.append(svg("path", { d: `M${x(t) - 3},${VB}V${Math.min(VB - 3, y(v)) + 3}q0,-3 3,-3t3,3V${VB}z`, fill: "#e3b45a" })); }
  else {
    let d = "", was = 0; for (const [t, v] of has) { d += `${was && t - was <= 1.5 * MIN ? "L" : "M"}${x(t).toFixed(1)},${y(v).toFixed(1)}`; was = t; }   // ช่วงที่เซิร์ฟปิด = เส้นขาด
    g.append(svg("path", { d, fill: "none", stroke: "#e3b45a", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    if (last && end - last[0] < 2 * MIN) g.append(svg("circle", { cx: x(last[0]), cy: y(last[1]), r: 4.5, fill: "#e3b45a", stroke: "#101a36", "stroke-width": 2 }));
  }
  if (!has.length) g.append(svg("text", { x: (VL + VW - VR) / 2, y: 76, "text-anchor": "middle" }, "ยังไม่มีข้อมูล"));
  const line = svg("line", { y1: VT, y2: VB, stroke: "#eef2fb", "stroke-opacity": .5, visibility: "hidden" }), tip = el("p", null, "tip"); g.append(line); tip.setAttribute("aria-live", "polite");
  g.setAttribute("aria-label", `กราฟ${name} 1 ชั่วโมงล่าสุด${last ? ` ล่าสุด ${unit(last[1])}` : ""}`);
  let at = -1;
  const point = (i) => { at = Math.max(0, Math.min(has.length - 1, i)); const p = has[at]; if (!p) return; line.setAttribute("x1", x(p[0])); line.setAttribute("x2", x(p[0])); line.setAttribute("visibility", "visible"); tip.textContent = `${clock(p[0])} น. · ${unit(p[1])}`; box.hold = p[0]; };
  const off = () => { at = -1; box.hold = 0; line.setAttribute("visibility", "hidden"); tip.textContent = ""; };
  g.onpointermove = g.onpointerdown = (e) => { const r = g.getBoundingClientRect(), t = end - (1 - ((e.clientX - r.left) / r.width * VW - VL) / (VW - VL - VR)) * 60 * MIN; let b = 0; has.forEach(([a], i) => { if (Math.abs(a - t) < Math.abs(has[b][0] - t)) b = i; }); point(b); };
  g.onpointerleave = off; g.onblur = off; g.onfocus = () => { if (g.matches(":focus-visible")) point(at < 0 ? has.length - 1 : at); };
  g.onkeydown = (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); point((at < 0 ? has.length : at) + s); } };
  const hold = box.hold, focus = box.contains(document.activeElement); box.replaceChildren(g, tip);
  if (focus) g.focus({ preventScroll: true }); if (hold) { const i = has.findIndex(([t]) => t === hold); if (i >= 0) point(i); }   // วาดใหม่ระหว่างชี้อยู่
}
const DOWN = { on: ["ออนไลน์", "#3aa76d"], plan: ["รี / ปิดเซิร์ฟเอง", "#7f90b8"], crash: ["เซิร์ฟเด้งเอง", "#e2574a"], gone: ["หน้าต่างเซิร์ฟถูกปิด หรือเครื่องดับ", "#d98a2b"] };
function drawUptime(h) {
  const start = h.now - 86400000, kind = (k) => (k === "on" || DOWN[k] ? k : "plan"), parts = [];
  h.moments.forEach(([t, k], i) => { const a = Math.max(start, t), b = i + 1 < h.moments.length ? h.moments[i + 1][0] : h.now; if (b > a || (k !== "on" && t >= start)) parts.push({ k: kind(k), a, b: Math.max(a, b), new: t >= start }); });
  const all = parts.reduce((s, p) => s + p.b - p.a, 0), on = parts.reduce((s, p) => s + (p.k === "on" ? p.b - p.a : 0), 0), pct = all ? on / all * 100 : 0;
  $("hp").textContent = all ? `ออนไลน์ ${pct === 100 ? 100 : Math.min(99.9, pct).toFixed(1)}%` : "เพิ่งเริ่มเก็บข้อมูล";
  const from = parts.length ? parts[0].a : h.now;
  $("hs").textContent = h.now - from > 86000000 ? "24 ชั่วโมงล่าสุด" : `เริ่มเก็บข้อมูล ${time(from)}`;
  $("hu").replaceChildren(...parts.map((p) => { const s = el("s"); s.style.flex = `${Math.max(1, p.b - p.a)} 0 ${p.k === "on" ? 0 : 6}px`; s.style.background = DOWN[p.k][1]; s.title = `${DOWN[p.k][0]} ${clock(p.a)} - ${clock(p.b)} น. (${span(Math.round((p.b - p.a) / 1000))})`; return s; }));
  $("hx").replaceChildren(el("span", time(from)), el("span", "ตอนนี้"));
  $("hl").replaceChildren(...Object.entries(DOWN).filter(([k]) => k === "on" || parts.some((p) => p.k === k && p.new)).map(([k, [name, c]]) => {
    const s = el("span"), i = el("s"), list = parts.filter((p) => p.k === k && p.new); i.style.background = c; s.append(i, k === "on" ? name : `${name} ${list.length} ครั้ง${k === "plan" ? "" : ` · ${list.slice(-3).map((p) => clock(p.a)).join(", ")} น.`}`); return s; }));
}
function meter(id, text, part, note) { const b = $(id); b.querySelector("b").textContent = text; b.querySelector("u").style.width = `${Math.max(0, Math.min(100, part))}%`; b.querySelector("small").textContent = note; }
function drawMachine(h) {
  const col = (i, f = (v) => v) => h.mins.map((m) => [m[0], m[i] < 0 ? null : f(m[i])]), top = (p) => Math.max(0, ...p.map(([, v]) => v || 0));
  drawUptime(h);
  const slow = [...h.mins.map((m) => [m[0], m[5], m[4]]), [h.now, h.slow[1], h.slow[0]]], times = slow.reduce((s, m) => s + m[2], 0);
  $("ht").textContent = times ? `${times.toLocaleString("en-US")} ครั้ง ใน 1 ชม.` : "ไม่กระตุกเลย ใน 1 ชม.";
  chart($("gs"), slow, { max: nice(top(slow), [200, 400, 1000, 2000, 4000]), unit: (v) => (v ? `ค้างนานสุด ${v} มิลลิวินาที` : "ไม่กระตุก"), bars: true, name: "เซิร์ฟกระตุก", now: h.now });
  const ping = col(3), cpu = col(1), ram = col(2, (v) => Math.round(v / 102.4) / 10), lastOf = (p) => { const x = p[p.length - 1]; return x && x[1] != null ? x[1] : null; };
  $("hg").textContent = lastOf(ping) == null ? "-" : lastOf(ping); chart($("gp"), ping, { max: nice(top(ping), [100, 200, 400, 1000]), unit: (v) => `${v} มิลลิวินาที`, name: "ปิงเฉลี่ย", now: h.now });
  $("hc").textContent = h.cpu < 0 ? "-" : `${h.cpu}%`; chart($("gu"), cpu, { max: 100, unit: (v) => `${v}%`, name: " CPU", now: h.now });
  $("hr").textContent = h.ram < 0 ? "-" : GB(h.ram); chart($("gr"), ram, { max: nice(top(ram), [4, 8, 16, 32, 64, 128]), unit: (v) => `${v} GB`, name: "แรม", now: h.now });
  const [c, used, total] = h.host, [disk, du, dt] = h.disk;
  meter("zc", c < 0 ? "-" : `${c}%`, c, `${h.cores} คอร์`);
  meter("zr", total < 0 ? "-" : `${(used / 1024).toFixed(1)} / ${Math.round(total / 1024)} GB`, used / total * 100, total < 0 ? "" : `เหลือ ${GB(total - used)}`);
  $("zd").firstChild.textContent = `ดิสก์ ${disk}`; meter("zd", dt < 0 ? "-" : `${Math.round(du)} / ${Math.round(dt)} GB`, du / dt * 100, dt < 0 ? "" : `เหลือ ${Math.round(dt - du)} GB`);
}
async function loadHealth() {
  clearTimeout(healthTimer); if (!$("wz").open) return;
  const h = await api("health"); if (!$("wz").open) return;
  if (h.error) say(WHY[h.error] || h.error); else { say(""); $("zz").hidden = false; drawMachine(h); }
  healthTimer = setTimeout(loadHealth, 5000);
}
$("mh").onclick = () => { openWin("wz"); loadHealth(); };
// ---- คำสั่งในเกม (web-control/commands.json) ----
const CMD_WHO = { p: "ผู้เล่นใช้ได้", a: "แอดมิน", s: "แอดมินที่มีสิทธิ์", t: "แอดมิน · ไว้ทดสอบ", c: "แอดมิน" };
let cmds = null, cmdGroup = -1, cmdWho = "";
function drawCmds() {
  const q = $("kq").value.trim().toLowerCase(), hit = (r) => (!cmdWho || (cmdWho === "p") === (r[3] === "p")) && (!q || r.join(" ").toLowerCase().includes(q)), found = cmds.map(([n, rows]) => [n, rows.filter(hit)]);
  $("kn").replaceChildren(...[["ทั้งหมด", found.reduce((s, f) => s + f[1].length, 0), -1], ...found.map(([n, rows], i) => [n, rows.length, i])].map(([n, c, i]) => { const b = el("button"); b.append(el("span", n), el("small", c)); b.setAttribute("aria-pressed", cmdGroup === i); b.onclick = () => { cmdGroup = i; drawCmds(); $("kl").scrollTop = 0; $("kn").children[i + 1].focus(); }; return b; }));
  const out = [];
  found.forEach(([n, rows], i) => {
    if (!rows.length || (cmdGroup >= 0 && cmdGroup !== i)) return;
    out.push(el("h3", n), ...rows.map(([c, how, what, who, eg]) => {
      const r = el("div", null, "kr"), m = el("div", who === "c" ? `เช็กระบบ${/^[A-Z]/.test(what) ? " " : ""}${what}` : what), b = el("button", "คัดลอก"), text = eg || c;
      if (how) m.append(el("small", `วิธีพิมพ์: ${how}`)); if (eg) m.append(el("small", `ตัวอย่าง: ${eg}`));
      b.setAttribute("aria-label", `คัดลอก ${text}`); b.onclick = async () => { b.textContent = (await copyText(text)) ? "คัดลอกแล้ว" : "คัดลอกไม่ได้"; setTimeout(() => { b.textContent = "คัดลอก"; }, 1500); };
      r.append(el("b", c), m, el("i", CMD_WHO[who], who === "p" ? "all" : ""), b); return r; }));
  });
  $("kl").replaceChildren(...(out.length ? out : [el("p", "ไม่เจอคำสั่งที่ค้นหา", "hint")]));
}
$("cb").onclick = async () => {
  openWin("wk"); if (cmds) return;
  const r = await api("commands"); if (Array.isArray(r)) { cmds = r; drawCmds(); } else say(WHY[r.error] || r.error);
};
$("kq").oninput = () => { cmdGroup = -1; if (cmds) drawCmds(); $("kl").scrollTop = 0; };
for (const b of document.querySelectorAll("#kw button")) b.onclick = () => { cmdWho = b.dataset.w; for (const x of document.querySelectorAll("#kw button")) x.setAttribute("aria-pressed", x === b); if (cmds) drawCmds(); $("kl").scrollTop = 0; };
$("ho").onclick = () => { openWin("wh"); $("h").scrollTop = 0; };
$("ub").onclick = () => { openWin("wu"); if (!last.update.busy) checkNow(); };
const checkNow = () => last.update.pick ? send("update", "") : ask(last.state === "on" ? "อัปเดตสคริปต์แล้วโหลดเข้าเซิร์ฟเลย? ระบบที่เปลี่ยนอาจสะดุดสักครู่ ผู้เล่นไม่หลุดจากเกม" : "อัปเดตสคริปต์? เซิร์ฟจะใช้ของใหม่ตอนเปิด", () => send("update", ""));
$("ua").onclick = () => ask(`อัป ${last.update.pending.filter((p) => p[4] !== "ok").length} ตัว? ${last.state === "on" ? "โหลดเข้าเซิร์ฟเลย บางระบบอาจสะดุดสักครู่ ผู้เล่นไม่หลุดจากเกม" : "เซิร์ฟจะใช้ของใหม่ตอนเปิด"}`, () => send("apply", "*"));
$("ux").onclick = () => $("wu").close();
$("out").onclick = async () => { await api("logout", ""); clearTimeout(timer); show(true); };
function ask(text, fn) { $("qt").textContent = text; todo = fn; $("q").showModal(); }
$("no").onclick = () => $("q").close();
$("yes").onclick = () => { $("q").close(); todo(); };
async function send(path, body) { const r = await api(path, body); say(r.error ? WHY[r.error] || r.error : ""); poll(); return !r.error; }
let power = "";
function askPower(kind) {
  const n = last && last.live ? last.live.players.length : 0; power = kind;
  $("rt").textContent = kind === "stop" ? "ปิดเซิร์ฟ" : "รีเซิร์ฟ"; $("ry").textContent = $("rt").textContent; $("rm").value = "0"; $("rw").value = $("rr").textContent = "";
  $("rp").textContent = `${kind === "stop" ? "จะไม่เปิดเองจนกว่าจะกดเปิด " : ""}${n ? `ผู้เล่น ${n} คนจะเห็นประกาศและนับถอยหลังบนจอก่อนหลุดจากเกม` : "ตอนนี้ไม่มีผู้เล่นออนไลน์"}`;
  $("rd").showModal(); $("rw").focus();
}
$("re").onclick = () => askPower("restart");
$("off").onclick = () => askPower("stop");
$("rn").onclick = () => $("rd").close();
$("rw").oninput = () => { $("rr").textContent = ""; };
$("rf").onsubmit = (e) => {
  e.preventDefault(); const why = $("rw").value.trim();
  if (!why) { $("rr").textContent = "ใส่เหตุผลก่อน"; $("rw").focus(); return; }
  $("rd").close(); send("power", `${power}\n${$("rm").value}\n${why}`);
};
$("ca").onclick = () => send("power", "cancel");
$("on").onclick = () => send("power", "start");
$("f").onsubmit = (e) => {
  e.preventDefault();
  const text = $("c").value.trim();
  if (!text) return;
  const go = async () => { if (await send("cmd", text)) $("c").value = ""; };
  if (/^(stop|quit|exit)$/i.test(text)) ask("คำสั่งนี้ปิดทั้งเซิร์ฟทันที ไม่มีเตือนผู้เล่นก่อน ยืนยันไหม", go); else go();
};
poll();
