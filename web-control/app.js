"use strict";
const $ = (id) => document.getElementById(id);
const HOUSES = { Gryffindor: "🦁 กริฟฟินดอร์", Slytherin: "🐍 สลิธีริน", Ravenclaw: "🦅 เรเวนคลอ", Hufflepuff: "🦡 ฮัฟเฟิลพัฟ", "": "🎩 ยังไม่มีบ้าน" };
const WHAT = { login: "เข้าเว็บ", restart: "รีเซิร์ฟ", stop: "ปิดเซิร์ฟ", start: "เปิดเซิร์ฟ", "auto:restart": "รีเซิร์ฟจากในเกมหรือตามเวลา", "auto:crash": "เซิร์ฟเด้ง" };
const WHY = {
  code: "เลขไม่ถูกต้องหรือหมดอายุ พิมพ์ /webcode ในเกมเพื่อขอใหม่", slow: "ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่", rights: "ยศของคุณไม่มีสิทธิ์ทำสิ่งนี้",
  state: "ทำตอนนี้ไม่ได้ เซิร์ฟกำลังเปลี่ยนสถานะหรือปิดอยู่", net: "ต่อเว็บไม่ได้ กำลังลองใหม่",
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
function show(login) { $("in").hidden = !login; $("app").hidden = login; if (login) { pos = -1; last = null; $("l").textContent = ""; $("code").focus(); } }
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
function draw(d) {
  const { live } = d, booting = d.state === "on" && !live && d.up < 120;
  $("me").textContent = `เข้าเว็บเป็น ${d.name}`;
  $("s").textContent = booting ? "🟡 กำลังเปิด" : { on: "🟢 ออนไลน์", pending: "🟡 กำลังจะรีหรือปิด", stopping: "🟡 กำลังปิด", off: "🔴 ปิดอยู่" }[d.state] || d.state;
  $("n").textContent = live ? `${live.players.length} / ${live.max}` : "-";
  $("u").textContent = d.state === "off" ? "-" : span(d.up);
  $("nx").textContent = live && live.next ? `${live.next} น.` : "-";
  $("pw").hidden = !d.power; $("f").hidden = !d.cmd;
  $("re").disabled = $("off").disabled = d.state !== "on"; $("on").disabled = d.state !== "off";
  $("send").disabled = d.state !== "on" && d.state !== "pending";
  $("h").replaceChildren(...d.audit.map(([t, who, what]) => { const r = el("div", null, "r"); r.append(el("span", WHAT[what] || what.replace(/^> /, "")), el("span", `${who || "อัตโนมัติ"} ${time(t)}`)); return r; }));
  drawPlayers(live); drawLog(d.log);
}
async function poll() {
  clearTimeout(timer);
  if (busy) return;
  busy = true;
  const d = await api("state" + (pos >= 0 ? `?pos=${pos}` : ""));
  busy = false;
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
$("out").onclick = async () => { await api("logout", ""); clearTimeout(timer); show(true); };
function ask(text, fn) { $("qt").textContent = text; todo = fn; $("q").showModal(); }
$("no").onclick = () => $("q").close();
$("yes").onclick = () => { $("q").close(); todo(); };
async function send(path, body) { const r = await api(path, body); $("msg").textContent = r.error ? WHY[r.error] || r.error : ""; poll(); return !r.error; }
const people = () => { const n = last && last.live ? last.live.players.length : 0; return n ? ` ผู้เล่น ${n} คนจะเห็นคำเตือน 30 วินาทีก่อนหลุดจากเกม` : ""; };
$("re").onclick = () => ask(`รีเซิร์ฟตอนนี้?${people()}`, () => send("power", "restart"));
$("off").onclick = () => ask(`ปิดเซิร์ฟ? จะไม่เปิดเองจนกว่าจะกดเปิด${people()}`, () => send("power", "stop"));
$("on").onclick = () => send("power", "start");
$("f").onsubmit = (e) => {
  e.preventDefault();
  const text = $("c").value.trim();
  if (!text) return;
  const go = async () => { if (await send("cmd", text)) $("c").value = ""; };
  if (/^(stop|quit|exit)$/i.test(text)) ask("คำสั่งนี้ปิดทั้งเซิร์ฟทันที ไม่มีเตือนผู้เล่นก่อน ยืนยันไหม", go); else go();
};
poll();
