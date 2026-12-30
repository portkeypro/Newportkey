// หน้าตลาดกลาง (v1.11.0): 🛒 ซื้อ · 📦 ลงขาย · 💰 ของฉัน · เงิน ของ ราคา และระยะ เซิร์ฟเวอร์ตรวจเองทั้งหมด
let D = null, tab = "buy", cat = "";
let item = "", offer = 0, qty = "1";        // แท็บซื้อ
let sell = "", sq = "1", sp = "";           // แท็บลงขาย
let sent = "", busyT = 0;                   // คำสั่งที่รอเซิร์ฟตอบ (กันกดซ้ำ)
const $ = (id) => document.getElementById(id), esc = PK.esc;
const num = (v) => Math.max(0, Math.floor(Number(String(v).replace(/[^0-9]/g, "")) || 0));
const f = (n) => Math.trunc(Number(n) || 0).toLocaleString("en-US");
const it = (k) => D.items[k] || { label: k, icon: "📦", image: "", category: "", maxStack: 1, weight: 0, owned: 0, lo: 0, hi: 0 };
const cur = () => esc(D.currency);
$("awn").innerHTML = "<i></i>".repeat(21);

// วาดส่วนที่เปลี่ยน โดยไม่ทำให้ช่องที่กำลังพิมพ์หลุด และไม่เลื่อนกลับบนสุด
function put(id, html) {
  const el = $(id), a = document.activeElement, keep = a && a.id && el.contains(a) && a.tagName === "INPUT" ? { id: a.id, at: a.selectionStart } : null;
  const sc = el.querySelector(".offers, .rows"), top = sc ? sc.scrollTop : 0, own = el.scrollTop;
  el.innerHTML = html; el.scrollTop = own;
  const sc2 = el.querySelector(".offers, .rows"); if (sc2) sc2.scrollTop = top;
  if (keep && $(keep.id)) { const n = $(keep.id); n.focus(); try { n.setSelectionRange(keep.at, keep.at); } catch { /* ไม่เป็นไร */ } }
}
const shelf = (cards, none) => {
  if (!cards.length) return `<div class="none">${none}</div>`;
  let h = ""; for (let i = 0; i < cards.length; i += 4) h += `<div class="sh">${cards.slice(i, i + 4).join("")}</div>`;
  return h;
};
const card = (k, attr, on, ban) => `<button class="g${on ? " on" : ""}" ${attr}="${esc(k)}" aria-pressed="${on}" ${ban ? "disabled" : ""}><span class="pc">${PK.iconHtml(it(k))}</span><span class="tag">${esc(it(k).label)}${ban ? `<small>${esc(ban)}</small>` : ""}</span></button>`;

// ---------------- 🛒 ซื้อ ----------------
function goods() {
  const m = new Map();
  for (const o of D.offers) { const g = m.get(o.k) || { k: o.k, min: Infinity, n: 0 }; g.min = Math.min(g.min, o.p); g.n += o.n; m.set(o.k, g); }
  const q = $("q").value.trim().toLowerCase(), s = $("sort").value;
  return [...m.values()].filter((g) => (!cat || it(g.k).category === cat) && it(g.k).label.toLowerCase().includes(q))
    .sort(s === "many" ? (a, b) => b.n - a.n : s === "exp" ? (a, b) => b.min - a.min : (a, b) => a.min - b.min);
}
const offersOf = (k) => D.offers.filter((o) => o.k === k).sort((a, b) => a.p - b.p || a.at - b.at);
function pickedOffer() { const L = offersOf(item); return L.find((o) => o.id === offer) || L.find((o) => !o.mine) || L[0]; }
function buyMax(o) {
  const d = it(o.k), caps = [o.n, Math.floor(D.money / o.p), Math.max(0, d.maxStack - d.owned)];
  if (d.weight > 0 && D.maxWeight > 0) caps.push(Math.floor(Math.max(0, D.maxWeight - D.weight) / d.weight));
  return Math.max(0, Math.min(...caps));
}
function buyWhy(o) {
  if (!D.on) return "ตลาดปิดชั่วคราว";
  if (!o) return "หมดแล้ว";
  if (o.mine) return "ของที่คุณลงขาย";
  if (D.money < o.p) return "เงินไม่พอ";
  const d = it(o.k); if (d.owned >= d.maxStack) return "ถือเต็มแล้ว";
  return buyMax(o) < 1 ? "กระเป๋าหนักเกิน" : "";
}
function drawBuy() {
  const L = goods(), cats = new Set(D.offers.map((o) => it(o.k).category));
  if (cat && !cats.has(cat)) cat = "";
  $("cats").innerHTML = [{ id: "", label: "ทั้งหมด" }, ...D.cats.filter((c) => cats.has(c.id))].map((c) => `<button data-cat="${esc(c.id)}" class="${c.id === cat ? "on" : ""}">${esc(c.label)}</button>`).join("");
  if (!L.some((g) => g.k === item)) { item = L.length ? L[0].k : ""; offer = 0; qty = "1"; }
  put("goods", shelf(L.map((g) => card(g.k, "data-item", g.k === item)), D.offers.length ? "ไม่เจอของที่ค้นหา" : "ยังไม่มีใครวางขายของ<br>ลงขายเป็นคนแรกได้ที่แท็บ 📦 ลงขาย"));
  drawOffers();
}
function drawOffers() {
  const L = item ? offersOf(item) : [];
  if (!L.length) { put("offers", `<div class="none">เลือกของบนชั้นเพื่อดูผู้ขาย</div>`); return; }
  const o = pickedOffer(), why = buyWhy(o), max = Math.max(1, buyMax(o)); offer = o.id;
  if (num(qty) > max) qty = String(max);
  const off = why ? "disabled" : "", low = L[0].p;
  put("offers", `<div class="head"><div><b>${esc(it(item).label)}</b><small>เลือกผู้ขาย ราคาต่อชิ้น · มีอยู่ ${it(item).owned}</small></div></div>
    <div class="offers">${L.map((x) => `<button class="of${x === o ? " on" : ""}" data-offer="${x.id}" aria-pressed="${x === o}"><span class="th">${PK.iconHtml(it(x.k))}<u>×${f(x.n)}</u></span><span><b>${f(x.p)} ${cur()}</b><i>ผู้ขาย ${esc(x.who)}</i></span><em>${x.mine ? "ของคุณ" : x.p === low ? "ถูกสุด" : ""}</em></button>`).join("")}</div>
    <div class="qty"><button class="alt" data-step="-1" aria-label="ลดจำนวน" ${off}>−</button><input id="qty" inputmode="numeric" maxlength="6" value="${esc(qty)}" aria-label="จำนวนที่ซื้อ" ${off}><button class="alt" data-step="1" aria-label="เพิ่มจำนวน" ${off}>+</button><button class="alt" data-most="1" ${off}>สูงสุด</button></div>
    <button class="go" data-buy="1"></button>`);
  drawBuyBtn();
}
function drawBuyBtn() {
  const b = document.querySelector("[data-buy]"), o = pickedOffer(); if (!b) return;
  const n = num(qty), why = buyWhy(o) || (n < 1 ? "ใส่จำนวน" : "");
  b.disabled = !!why || !!sent; b.textContent = why || `ซื้อ ${f(n)} ชิ้น · ${f(n * o.p)} ${D.currency}`;
}

// ---------------- 📦 ลงขาย ----------------
const lowest = (k) => { const L = offersOf(k); return L.length ? L[0].p : 0; };
const feeOf = (t) => (t > 0 ? Math.max(D.rule.feeMin, Math.ceil(Math.round(t * D.rule.fee * 100) / 10000)) : 0);
function pickSell(k) { sell = k; sq = "1"; sp = String(lowest(k) || it(k).lo || ""); }
function drawSell() {
  const can = D.bag.filter((x) => !x.ban);
  if (!can.some((x) => x.k === sell)) { if (can.length) pickSell(can[0].k); else sell = ""; }
  $("used").textContent = `ลงขายอยู่ ${D.mine.length} / ${D.rule.slots} รายการ`;
  put("bag", shelf([...can, ...D.bag.filter((x) => x.ban)].map((x) => card(x.k, "data-sell", x.k === sell, x.ban)), "ไม่มีของในกระเป๋า"));
  if (!sell) { put("sell", `<div class="none">ไม่มีของที่ลงขายได้</div>`); return; }
  const d = it(sell), low = lowest(sell);
  if (num(sq) > d.owned) sq = String(d.owned);
  put("sell", `<div class="head"><span class="big">${PK.iconHtml(d)}</span><div><b>${esc(d.label)}</b><small>มี ${f(d.owned)} ชิ้น · ถูกสุดในตลาด ${low ? f(low) : "-"}</small></div></div>
    <div class="two"><label>จำนวน<span><input id="sq" inputmode="numeric" maxlength="6" value="${esc(sq)}"><button class="alt" data-sall="1">ทั้งหมด</button></span></label><label>ราคาต่อชิ้น<input id="sp" inputmode="numeric" maxlength="10" value="${esc(sp)}"></label></div>
    <div class="mut" id="lim">${d.lo || d.hi ? `ตั้งราคาได้ ${f(d.lo || 1)}${d.hi ? ` ถึง ${f(d.hi)}` : " ขึ้นไป"} ต่อชิ้น` : "ตั้งราคาเองได้ตามต้องการ"}</div>
    <div class="sum"><div class="row"><span>ราคารวม</span><b id="s-total"></b></div><div class="row"><span>ค่าวาง ${D.rule.fee}% จ่ายตอนนี้ ไม่คืน</span><b class="neg" id="s-fee"></b></div><div class="row"><span>หักตอนขายได้ ${D.rule.cut}%</span><b class="neg" id="s-cut"></b></div></div>
    <div class="net"><span>ขายหมดได้เงิน</span><b id="s-net"></b></div>
    <div class="mut grow">วางขายได้ ${D.rule.days} วัน ขายไม่ออกรับของคืนได้ที่แท็บของฉัน</div><button class="go" data-list="1"></button>`);
  drawSum();
}
function drawSum() {
  const b = document.querySelector("[data-list]"); if (!b) return;
  const d = it(sell), n = num(sq), p = num(sp), t = n * p, fee = feeOf(t), cut = Math.floor(Math.round(t * D.rule.cut * 100) / 10000);
  const badP = p < 1 || (d.lo && p < d.lo) || (d.hi && p > d.hi);
  $("s-total").textContent = f(t); $("s-fee").textContent = `-${f(fee)}`; $("s-cut").textContent = `-${f(cut)}`; $("s-net").textContent = f(t - fee - cut);
  $("lim").classList.toggle("bad", !!(sp && badP));
  const why = !D.on ? "ตลาดปิดชั่วคราว" : D.mine.length >= D.rule.slots ? `ลงขายครบ ${D.rule.slots} รายการแล้ว` : n < 1 ? "ใส่จำนวน" : n > d.owned ? `มีแค่ ${f(d.owned)} ชิ้น` : p < 1 ? "ใส่ราคาต่อชิ้น" : badP ? "ราคาไม่อยู่ในช่วงที่ตั้งได้" : fee > D.money ? "เงินไม่พอจ่ายค่าวาง" : "";
  b.disabled = !!why || !!sent; b.textContent = why || `ลงขาย · จ่ายค่าวาง ${f(fee)}`;
}

// ---------------- 💰 ของฉัน ----------------
function leftText(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `เหลือ ${d} วัน${h ? ` ${h} ชั่วโมง` : ""}` : h ? `เหลือ ${h} ชั่วโมง` : `เหลือ ${m} นาที`;
}
function drawMine() {
  const coin = `<img src="/Portkey_Bag/ui/skin/sickle.png" alt="">`, th = (k) => `<span class="th">${PK.iconHtml(it(k))}</span>`;
  put("p-mine", `<div class="cash"><span class="coins" aria-hidden="true">${coin.repeat(3)}</span><div class="grow"><span class="mut">เงินขายของในร้าน (หัก ${D.rule.cut}% แล้ว)</span><strong>${f(D.wait)} ${cur()}</strong></div><button class="go" data-claim="1" ${D.wait > 0 && !sent ? "" : "disabled"}>${D.wait > 0 ? "รับเงิน" : "ยังไม่มีเงิน"}</button></div>
    <div class="row"><span>ของที่วางขาย</span><span>${D.mine.length} / ${D.rule.slots} รายการ</span></div>
    <div class="rows">${D.mine.map((m) => `<div class="it">${th(m.k)}<div class="nm"><b>${esc(it(m.k).label)} ×${f(m.n)}</b><span class="mut">${f(m.p)} ${cur()}ต่อชิ้น</span></div>
      <div class="pg"><div class="row"><span>ขายแล้ว ${f(m.sold)} / ${f(m.n)}</span><b>${m.sold ? `ได้เงิน ${f(m.got)}` : ""}</b></div><div><i style="width:${Math.round((m.sold / m.n) * 100)}%"></i></div></div>
      <div class="st${m.st ? " bad" : ""}">${m.st === "down" ? "แอดมินถอดออก" : m.st === "over" ? "หมดเวลา ขายไม่ออก" : leftText(m.left)}</div><button class="go" data-back="${m.id}" ${sent ? "disabled" : ""}>รับของคืน</button></div>`).join("") || `<div class="none">ไม่มีของวางขายอยู่</div>`}
      ${D.done.length ? `<div>ขายหมดแล้ว</div>${D.done.map((m) => `<div class="it done">${th(m.k)}<div class="nm"><b>${esc(it(m.k).label)} ×${f(m.n)}</b><span class="mut">${f(m.p)} ${cur()}ต่อชิ้น</span></div><strong>ขายได้เงิน ${f(m.got)} ${cur()}</strong></div>`).join("")}` : ""}</div>`);
}

const FOOT = { buy: "ซื้อแล้วของเข้ากระเป๋าทันที", sell: "ของที่ลงขายจะย้ายจากกระเป๋าไปฝากที่ตลาด", mine: "ไม่ต้องออนไลน์ก็ขายได้ เงินรออยู่ที่ตลาด" };
function render() {
  if (!D) return;
  const t = $("title"); t.textContent = D.name; t.className = D.name.length > 26 ? "xlong" : D.name.length > 13 ? "long" : "";
  $("money").textContent = `${f(D.money)} ${D.currency}`;
  $("foot").textContent = `⚖️ ${f(D.weight)} / ${f(D.maxWeight)} · ${FOOT[tab]}`;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  for (const k of ["buy", "sell", "mine"]) $(`p-${k}`).hidden = k !== tab;
  if (tab === "buy") drawBuy(); else if (tab === "sell") drawSell(); else drawMine();
}
function ask(op, d) {
  if (sent) return;
  sent = op; clearTimeout(busyT); busyT = setTimeout(() => { sent = ""; render(); }, 4000);
  PK.send("pk:mk", { shopId: D.id, op, ...d }); render();
}

document.addEventListener("input", (e) => {
  if (!D) return;
  const id = e.target.id;
  if (id === "q") { drawBuy(); return; }
  if (!["qty", "sq", "sp"].includes(id)) return;
  let v = String(e.target.value).replace(/[^0-9]/g, "");
  if (id === "qty") { const m = Math.max(1, buyMax(pickedOffer())); if (num(v) > m) v = String(m); qty = v; }
  if (id === "sq") { if (num(v) > it(sell).owned) v = String(it(sell).owned); sq = v; }
  if (id === "sp") sp = v;
  if (e.target.value !== v) e.target.value = v;
  if (id === "qty") drawBuyBtn(); else drawSum();
});
$("sort").addEventListener("change", () => { if (D) drawBuy(); });
document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || !D || b.disabled) return;
  const d = b.dataset;
  if (d.tab) { tab = d.tab; render(); }
  else if (d.cat !== undefined) { cat = d.cat; drawBuy(); }
  else if (d.item) { item = d.item; offer = 0; qty = "1"; drawBuy(); }
  else if (d.offer) { offer = Number(d.offer); qty = "1"; drawOffers(); }
  else if (d.step) { qty = String(Math.min(Math.max(1, num(qty) + Number(d.step)), Math.max(1, buyMax(pickedOffer())))); drawOffers(); }
  else if (d.most) { qty = String(Math.max(1, buyMax(pickedOffer()))); drawOffers(); }
  else if (d.buy) { const o = pickedOffer(); ask("buy", { offer: o.id, qty: num(qty) }); }
  else if (d.sell) { pickSell(d.sell); drawSell(); }
  else if (d.sall) { sq = String(it(sell).owned); drawSell(); }
  else if (d.list) ask("list", { itemId: sell, qty: num(sq), price: num(sp) });
  else if (d.back) ask("back", { id: Number(d.back) });
  else if (d.claim) ask("claim", {});
});

PK.on("pk:dark", (d) => document.documentElement.classList.toggle("dark", !!(d && d.on)));
PK.on("pk:data", (d) => { if (!d || !d.items) return; D = d; render(); $("mk").classList.add("ready"); });
// คำตอบของคำสั่ง (pk:msg) มาก่อนข้อมูลใหม่ · แจ้งเตือน "ขายได้แล้ว" (note) ไม่ใช่คำตอบ
PK.on("pk:msg", (d) => {
  if (!d) return;
  PK.toast(d.msg, d.ok !== false);
  if (d.note || !sent) return;
  const op = sent; sent = ""; clearTimeout(busyT);
  if (d.ok !== false) { if (op === "buy") qty = "1"; if (op === "list") { sq = "1"; tab = "mine"; } }
  render();
});
PK.on("pk:alert", (d) => { if (d) PK.toast(`${d.title}: ${d.text}`, false); });
function fit() { $("mk").style.zoom = Math.min(innerWidth / 1100, innerHeight / 760, Math.max(1, innerHeight / 1080)); }
addEventListener("resize", fit); fit();
setTimeout(() => $("mk").classList.add("ready"), 3000);   // ข้อมูลไม่มา = โชว์ไว้ก่อน จะได้กดปิดได้
PK.ready();
