"use strict";
const $ = (id) => document.getElementById(id);
const HOUSES = { Gryffindor: "🦁 กริฟฟินดอร์", Slytherin: "🐍 สลิธีริน", Ravenclaw: "🦅 เรเวนคลอ", Hufflepuff: "🦡 ฮัฟเฟิลพัฟ", "": "🎩 ยังไม่มีบ้าน" };
const WHAT = { login: "เข้าเว็บ", restart: "รีเซิร์ฟ", stop: "ปิดเซิร์ฟ", start: "เปิดเซิร์ฟ", update: "อัปสคริปต์ทั้งหมด", password: "ตั้งรหัสผ่าน", cancel: "ยกเลิกรี / ปิดเซิร์ฟ", "auto:restart": "รีเซิร์ฟจากในเกมหรือตามเวลา", "auto:crash": "เซิร์ฟเด้ง" };
const WHY = {
  code: "เลขไม่ถูกต้องหรือหมดอายุ พิมพ์ /webcode ในเกมเพื่อขอใหม่", slow: "ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่", rights: "ยศของคุณไม่มีสิทธิ์ทำสิ่งนี้",
  plan: "มีคนสั่งรีหรือปิดเซิร์ฟไว้แล้ว ถ้าจะเปลี่ยนให้กดยกเลิกก่อน",
  state: "ทำตอนนี้ไม่ได้ เซิร์ฟกำลังเปลี่ยนสถานะหรือปิดอยู่", net: "ต่อเว็บไม่ได้ กำลังลองใหม่",
  password: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง", user: "ชื่อผู้ใช้ต้องยาว 3-20 ตัว ใช้ตัวอักษร ตัวเลข _ . - และห้ามเป็นตัวเลขล้วน", weak: "รหัสผ่านต้องยาวอย่างน้อย 10 ตัว และห้ามมีชื่อผู้ใช้อยู่ข้างใน",
  taken: "มีคนใช้ชื่อผู้ใช้นี้แล้ว", old: "จะเปลี่ยนรหัสต้องเพิ่งเข้าเว็บไม่เกิน 10 นาที กดออกจากเว็บ แล้วเข้าใหม่ก่อน", save: "บันทึกไฟล์ไม่ได้ ลองใหม่อีกครั้ง", busy: "กำลังอัปเดตอยู่ รอสักครู่", what: "ไม่มีตัวที่ต้องโหลดแล้ว",
};
const LOG_MAX = 200000;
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
function drawPlayers(live) {
  const groups = new Map(Object.keys(HOUSES).map((h) => [h, []]));
  for (const p of live ? live.players : []) (groups.get(p.h) || groups.get("")).push(p.n);
  const out = [];
  for (const [h, names] of groups) {
    if (!names.length) continue;
    const box = el("div"), head = el("h3", HOUSES[h]), list = el("ul");
    head.append(el("b", `${names.length} คน`)); for (const n of names) list.append(el("li", n));
    box.append(head, list); out.push(box);
  }
  $("ps").replaceChildren(...(out.length ? out : [el("span", live ? "ไม่มีผู้เล่นออนไลน์" : "ยังไม่มีข้อมูลผู้เล่น", "hint")]));
}
const ver = ([, from, to, kind]) => (kind === "dep" ? "หยุดตามตัวที่โหลดใหม่ กำลังเปิดคืน" : kind === "disk" ? `${to} (ลงไฟล์ไว้ก่อนหน้า ยังไม่ได้โหลด)` : kind === "new" ? `${to} (ใหม่)` : from === to ? `${to} (เลขเดิม ไฟล์เปลี่ยน)` : `${from} → ${to}`);
const ICON = { find: "ยังไม่อัป", wait: "⚪ รอ", load: "🟡 กำลังโหลด", ok: "✅ ใช้งานได้แล้ว", bad: "❌ เปิดไม่ขึ้น" };
let upKey = "", upClosed = -1;
// pick = ตัวเปิดเซิร์ฟ 1.4.0+ (เช็กก่อนแล้วเลือกอัป) · รุ่นเก่ากว่ากดแล้วลงให้ทุกตัวเลย
function drawUpdate(d) {
  const u = d.update;
  $("ub").hidden = !u;
  $("up").hidden = !u || (!u.busy && !u.stale && (upClosed === u.at || !(u.at || u.pending.length)));
  if (!u) return;
  const is = (...s) => u.pending.filter((p) => s.includes(p[4])).length, find = is("find"), bad = is("bad"), run = is("wait", "load"), on = d.state === "on";
  const can = !u.busy && (on || d.state === "off"), ready = (p) => can && (p[4] === "find" || (on && p[4] !== "ok"));
  $("ub").disabled = $("ux").disabled = u.busy; $("ub").textContent = u.pick ? "เช็กอัปเดต" : "อัปเดตสคริปต์";
  $("us").hidden = !u.stale || u.busy;
  $("ut").className = u.error && !u.busy ? "bad" : "";
  $("ut").textContent = u.busy ? (u.checking || !run ? "กำลังเช็กของใหม่จาก GitHub" : is("load") ? `กำลังอัป เหลือ ${run} ตัว` : "กำลังลงไฟล์") : u.error ? `ไม่สำเร็จ เซิร์ฟยังใช้ของเดิม: ${u.error}`
    : u.failed.length ? `คัดลอกไม่สำเร็จ: ${u.failed.join(", ")} ลองอีกครั้ง`
      : bad ? `เปิดไม่ขึ้น ${bad} ตัว ตัวอื่นไม่กระทบ ดูสาเหตุข้างบน`
        : find ? `มีของใหม่ ${find} ตัว ยังไม่ได้ลงเซิร์ฟ`
          : run ? (on ? `ลงไฟล์แล้ว ${run} ตัว เหลือโหลดเข้าเซิร์ฟ` : "ลงไฟล์แล้ว เซิร์ฟจะใช้ของใหม่เองตอนเปิด")
            : u.pending.length ? "เสร็จแล้ว ถ้าแก้หน้าตาในเกม ผู้เล่นต้องออกแล้วเข้าใหม่" : u.at ? "ไม่มีของใหม่ เซิร์ฟเป็นรุ่นล่าสุดแล้ว" : "";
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
// "restart 5: เหตุผล" → "รีเซิร์ฟ ในอีก 5 นาที · เหตุผล"
const did = (w) => { const m = /^(restart|stop)(?: (\d+))?(?:: (.*))?$/.exec(w); return m ? `${WHAT[m[1]]}${m[2] ? ` ในอีก ${m[2]} นาที` : ""}${m[3] ? ` · ${m[3]}` : ""}` : WHAT[w] || w.replace(/^> /, "").replace(/^update /, "อัป "); };
// แผนรี / ปิดที่นับถอยหลังอยู่ (สั่งจากเว็บหรือในเกมก็ได้)
let planEnd = 0;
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
  $("re").disabled = $("off").disabled = d.state !== "on" || !!plan; $("on").disabled = d.state !== "off";
  $("send").disabled = d.state !== "on" && d.state !== "pending";
  $("h").replaceChildren(...d.audit.map(([t, who, what]) => { const r = el("div", null, "r"); r.append(el("span", did(what)), el("span", `${who || "อัตโนมัติ"} ${time(t)}`)); return r; }));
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
  if (d.error) $("msg").textContent = WHY[d.error] || d.error;
  else { if ($("msg").textContent === WHY.net) $("msg").textContent = ""; if (!last) show(false); last = d; draw(d); }
  timer = setTimeout(poll, document.hidden ? 15000 : 1500);
}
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
$("ub").onclick = () => (upClosed = -1, last.update.pick) ? send("update", "") : ask(last.state === "on" ? "อัปเดตสคริปต์แล้วโหลดเข้าเซิร์ฟเลย? ระบบที่เปลี่ยนอาจสะดุดสักครู่ ผู้เล่นไม่หลุดจากเกม" : "อัปเดตสคริปต์? เซิร์ฟจะใช้ของใหม่ตอนเปิด", () => send("update", ""));
$("ua").onclick = () => ask(`อัป ${last.update.pending.filter((p) => p[4] !== "ok").length} ตัว? ${last.state === "on" ? "โหลดเข้าเซิร์ฟเลย บางระบบอาจสะดุดสักครู่ ผู้เล่นไม่หลุดจากเกม" : "เซิร์ฟจะใช้ของใหม่ตอนเปิด"}`, () => send("apply", "*"));
$("ux").onclick = () => { upClosed = last.update.at; draw(last); };
$("out").onclick = async () => { await api("logout", ""); clearTimeout(timer); show(true); };
function ask(text, fn) { $("qt").textContent = text; todo = fn; $("q").showModal(); }
$("no").onclick = () => $("q").close();
$("yes").onclick = () => { $("q").close(); todo(); };
async function send(path, body) { const r = await api(path, body); $("msg").textContent = r.error ? WHY[r.error] || r.error : ""; poll(); return !r.error; }
let power = "";
function askPower(kind) {
  const n = last && last.live ? last.live.players.length : 0; power = kind;
  $("rt").textContent = kind === "stop" ? "ปิดเซิร์ฟ" : "รีเซิร์ฟ"; $("ry").textContent = $("rt").textContent; $("rm").value = "0"; $("rw").value = "";
  $("rp").textContent = `${kind === "stop" ? "จะไม่เปิดเองจนกว่าจะกดเปิด " : ""}${n ? `ผู้เล่น ${n} คนจะเห็นประกาศและนับถอยหลังบนจอก่อนหลุดจากเกม` : "ตอนนี้ไม่มีผู้เล่นออนไลน์"}`;
  $("rd").showModal();
}
$("re").onclick = () => askPower("restart");
$("off").onclick = () => askPower("stop");
$("rn").onclick = () => $("rd").close();
$("rf").onsubmit = (e) => { e.preventDefault(); $("rd").close(); send("power", `${power}\n${$("rm").value}\n${$("rw").value.trim()}`); };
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
