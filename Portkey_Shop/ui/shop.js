// หน้าร้านค้า: ซื้อของ และขายของให้ร้าน (v1.6.0) · เซิร์ฟเวอร์ตรวจเงิน ระยะ น้ำหนัก สต็อก และจำนวนของเอง
// v1.8.0 การ์ดเล็ก (รูป ชื่อ ราคา) · กดเลือกแล้วรายละเอียด จำนวน และปุ่มซื้อ/ขายอยู่แถบล่างที่เดียว
let data = null;
let tab = "buy";
let qty = 1;
let sent = false;                       // กดซื้อ/ขายแล้ว รอเซิร์ฟตอบ · สำเร็จ = จำนวนกลับเป็น 1 · ไม่สำเร็จ = คงเลขเดิม
const sel = { buy: "", sell: "" };      // ของที่เลือกไว้ แยกตามแท็บ
const $ = (id) => document.getElementById(id);

// v1.6.0 จำนวนมากที่สุดที่ซื้อ/ขายได้ (กดแล้วแค่ใส่เลข ยังไม่ซื้อ/ขาย)
function buyMax(it) {
  const caps = [Math.max(0, (it.maxStack || Infinity) - (it.owned || 0))];
  if (it.maxQty > 0) caps.push(it.maxQty);
  if (it.limited) caps.push(Math.max(0, it.qty || 0));
  if (it.price > 0) caps.push(Math.floor((it.cur ? Number(it.curHave) || 0 : Number(data.money) || 0) / it.price));   // cur = จ่ายด้วยของแทนเงิน (ร้านสัตว์: แลกน้ำผึ้ง)
  if (it.weight > 0 && data.maxWeight > 0) caps.push(Math.floor(Math.max(0, data.maxWeight - data.weight) / it.weight));
  const n = Math.min(...caps);
  return Number.isFinite(n) ? n : 999;
}
function sellMax(it) {
  const n = Math.max(0, it.owned || 0);
  return it.left !== null && it.left !== undefined ? Math.min(n, it.left) : n;
}

// v1.6.0 แท็บขายขึ้นของที่ร้านรับซื้อครบทุกอย่าง · ที่มีในตัวขึ้นก่อน
const items = () => (tab === "sell" ? data.buy.slice().sort((a, b) => (b.owned > 0 ? 1 : 0) - (a.owned > 0 ? 1 : 0)) : data.stock);
const picked = () => items().find((x) => x.itemId === sel[tab]);
const maxOf = (it) => Math.max(1, tab === "sell" ? sellMax(it) : buyMax(it));
const clampQty = (n, it) => Math.min(Math.max(1, Math.floor(Number(n)) || 1), maxOf(it));
// ทำไมถึงซื้อ/ขายไม่ได้ (ว่าง = ทำได้) · ขึ้นเป็นข้อความบนปุ่ม
function blocked(it) {
  if (tab === "sell") return !(it.owned > 0) ? "ไม่มีของ" : it.left === 0 ? "ขายครบแล้ววันนี้" : "";
  if (it.limited && it.qty <= 0) return "หมด";
  if (it.owned >= it.maxStack) return "ถือเต็มแล้ว";
  if (it.cur) { if ((it.curHave || 0) < it.price) return `${it.cur}ไม่พอ`; } else if (it.price > data.money) return "เงินไม่พอ";
  return buyMax(it) < 1 ? "กระเป๋าหนักเกิน" : "";
}
function renderGrid() {
  const list = items();
  if (!list.length) { $("bar").hidden = true; return `<div class="muted">${PK.esc((tab === "sell" ? data.sellEmpty : "") || "ร้านนี้ไม่มีของขาย")}</div>`; }
  if (!picked()) { sel[tab] = (list.find((x) => !blocked(x)) || list[0]).itemId; qty = 1; }
  return list.map((it) => {
    const none = tab === "sell" ? !(it.owned > 0) : it.limited && it.qty <= 0;
    const price = none ? (tab === "sell" ? "ไม่มีของ" : "หมด") : it.cur ? `${PK.esc(it.cur)} ${it.price} ชิ้น` : `${it.price} ${PK.esc(data.currency)}`;
    return `<button class="it${none ? " none" : ""}" data-pick="${PK.esc(it.itemId)}" aria-pressed="${it.itemId === sel[tab]}" title="${PK.esc(it.label)}">
      ${PK.iconHtml(it)}<b>${PK.esc(it.label)}</b><span class="pr">${price}</span></button>`;
  }).join("");
}
function renderBar() {
  const it = picked(); if (!it) return;
  const why = blocked(it), off = why ? "disabled" : "";
  qty = clampQty(qty, it);
  const have = tab === "sell"
    ? `มีอยู่ ${it.owned || 0} ชิ้น${it.left !== null && it.left !== undefined ? ` · วันนี้ขายได้อีก ${it.left} ชิ้น` : ""}`
    : it.cur ? `มี${PK.esc(it.cur)} ${it.curHave || 0} ชิ้น · มีอยู่ ${it.owned}/${it.maxStack}`
    : `${it.limited ? `ร้านเหลือ ${it.qty}` : "ไม่จำกัด"} · มีอยู่ ${it.owned}/${it.maxStack}`;
  $("bar").hidden = false;
  $("bar").innerHTML = `<div class="inf"><b>${PK.esc(it.label)}</b><div>${PK.esc(it.desc || "")}</div><small>${have}</small></div>
    <div class="qty"><button class="btn alt" data-step="-1" aria-label="ลดจำนวน" ${off}>−</button><input id="qty" type="number" min="1" max="${maxOf(it)}" value="${qty}" aria-label="จำนวน" ${off}><button class="btn alt" data-step="1" aria-label="เพิ่มจำนวน" ${off}>+</button><button class="btn alt" data-most="1" title="ใส่จำนวนมากที่สุดที่ทำได้ (ยังไม่ซื้อ/ขาย)" ${off}>สูงสุด</button></div>
    <button class="btn go" data-go="1" ${off}></button>${allHtml()}`;
  drawTotal();
}
// v1.10.0 ขายทั้งหมด: เฉพาะร้านที่รองรับ (ร้านสัตว์ ร้านตกปลา)
function allHtml() {
  if (tab !== "sell" || !data.sellAll) return "";
  const total = data.buy.reduce((t, x) => t + (x.owned || 0) * x.price, 0);
  return `<button class="btn alt all" data-all="1" ${data.buy.some((x) => x.owned > 0) ? "" : "disabled"}>ขายทั้งหมด · ${total} ${PK.esc(data.currency)}</button>`;
}
function drawTotal() {
  const it = picked(), go = document.querySelector("#bar .go"); if (!it || !go) return;
  go.textContent = blocked(it) || (it.cur ? `แลก ${qty} ชิ้น · ${it.cur} ${qty * it.price} ชิ้น` : `${tab === "sell" ? "ขาย" : "ซื้อ"} ${qty} ชิ้น · ${qty * it.price} ${data.currency}`);
}

function render() {
  if (!data) return;
  data.stock = data.stock || []; data.buy = data.buy || [];
  // ร้านที่ไม่รับซื้อ ไม่ต้องมีแท็บ · ร้านที่รับซื้ออย่างเดียว เปิดแท็บขายให้เลย
  const canSell = data.buy.length > 0 || !!data.sellEmpty;   // sellEmpty = ร้านรับซื้อ แต่ตอนนี้ยังไม่มีของในตัว
  $("tabs").style.display = canSell && data.stock.length ? "" : "none";   // v2.0.0 มีทั้งซื้อและขายถึงจะขึ้นแท็บ
  if (!canSell) tab = "buy";
  else if (!data.stock.length) tab = "sell";
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  $("title").textContent = data.name;
  $("money").textContent = `💰 ${data.money} ${data.currency}`;
  $("weight").hidden = !(data.maxWeight > 0);
  $("weight").textContent = `⚖️ ${data.weight} / ${data.maxWeight}`;
  $("grid").innerHTML = renderGrid();
  renderBar();
}

document.addEventListener("input", (e) => {
  if (e.target.id !== "qty") return;
  qty = clampQty(e.target.value, picked()); drawTotal();
});
document.addEventListener("change", (e) => { if (e.target.id === "qty") e.target.value = qty; });
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || !data) return;
  if (b.closest("#dlg")) { $("dlg").classList.remove("show"); return; }
  if (b.dataset.tab) { tab = b.dataset.tab; qty = 1; sent = false; render(); return; }
  if (b.dataset.pick) {
    sel[tab] = b.dataset.pick; qty = 1; sent = false;
    document.querySelectorAll("[data-pick]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderBar(); return;
  }
  if (b.dataset.all) { sent = true; PK.send("pk:sellAll", { shopId: data.id }); return; }
  const it = picked(); if (!it) return;
  if (b.dataset.step || b.dataset.most) {
    qty = b.dataset.most ? maxOf(it) : clampQty(qty + Number(b.dataset.step), it);
    $("qty").value = qty; drawTotal(); return;
  }
  if (b.dataset.go) { sent = true; PK.send(tab === "sell" ? "pk:sell" : "pk:buy", { shopId: data.id, itemId: it.itemId, qty }); }
});

PK.on("pk:dark", (d) => document.documentElement.classList.toggle("dark", !!(d && d.on)));
PK.on("pk:data", (d) => {
  const other = !!(data && d && data.id !== d.id);
  if (sent || other) { qty = 1; sent = false; }
  if (other) tab = "buy";
  data = d; render(); showWin();
});
PK.on("pk:msg", (d) => { if (!d) return; if (d.ok === false) sent = false; PK.toast(d.msg, d.ok !== false); });
PK.on("pk:alert", (d) => {
  if (!d) return;
  sent = false;
  $("dlg-box").innerHTML = `<b>${PK.esc(d.title)}</b><div>${PK.esc(d.text)}</div><div class="row" style="justify-content:flex-end"><button class="btn">ตกลง</button></div>`;
  $("dlg").classList.add("show");
});
// v1.10.1 หน้าต่างโผล่หลังวาดสินค้าเสร็จ · ข้อมูลไม่มาใน 3 วิ = โชว์ไว้ก่อน จะได้กดปิดได้
function showWin() { document.querySelector(".shopwin").classList.add("ready"); }
setTimeout(showWin, 3000);
PK.ready();
