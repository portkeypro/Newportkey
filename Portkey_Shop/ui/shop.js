// หน้าร้านค้า: ซื้อของ และขายของให้ร้าน (v1.6.0) · เซิร์ฟเวอร์ตรวจเงิน ระยะ น้ำหนัก สต็อก และจำนวนของเอง
let data = null;
let tab = "buy";
const $ = (id) => document.getElementById(id);

function renderBuy() {
  if (!data.stock.length) return `<div class="muted">ร้านนี้ไม่มีของขาย${data.buy.length ? " ลองดูแท็บ 💰 ขาย" : ""}</div>`;
  return data.stock.map((it) => {
    const out = it.limited && it.qty <= 0;
    const full = it.owned >= it.maxStack;
    return `
    <div class="card">
      ${PK.iconHtml(it)}
      <b>${PK.esc(it.label)}</b>
      <span>${it.price} ${PK.esc(data.currency)}</span>
      <div class="desc">${PK.esc(it.desc || "")}</div>
      <span class="muted">${it.limited ? `เหลือ ${it.qty}` : "ไม่จำกัด"} · มีอยู่ ${it.owned}/${it.maxStack}</span>
      <div class="row" style="justify-content:center">
        <input type="number" min="1" value="1" style="width:56px" id="q-${PK.esc(it.itemId)}">
        <button class="btn alt" data-buymax="${PK.esc(it.itemId)}" title="ใส่จำนวนมากที่สุดที่ซื้อได้" ${out || full ? "disabled" : ""}>สูงสุด</button>
        <button class="btn" data-buy="${PK.esc(it.itemId)}" ${out || full ? "disabled" : ""}>${out ? "หมด" : full ? "เต็ม" : "ซื้อ"}</button>
      </div>
    </div>`;
  }).join("");
}

function renderSell() {
  // v1.6.0 ขึ้นของที่ร้านรับซื้อครบทุกอย่าง · ไม่มีในตัว = 0 ชิ้น (จาง กดไม่ได้) · ที่มีขึ้นก่อน
  const list = data.buy.slice().sort((a, b) => (b.owned > 0 ? 1 : 0) - (a.owned > 0 ? 1 : 0));
  return list.map((it) => {
    const none = !(it.owned > 0), off = none || it.left === 0;
    return `
    <div class="card${none ? " none" : ""}">
      ${PK.iconHtml(it)}
      <b>${PK.esc(it.label)}</b>
      <span class="sellp">รับซื้อชิ้นละ ${it.price} ${PK.esc(data.currency)}</span>
      <div class="desc">${PK.esc(it.desc || "")}</div>
      <span class="muted">มีอยู่ ${it.owned || 0} ชิ้น${it.left !== null && it.left !== undefined ? ` · วันนี้ขายได้อีก ${it.left} ชิ้น` : ""}</span>
      <div class="row" style="justify-content:center">
        <input type="number" min="1" max="${it.owned || 0}" value="${none ? 0 : 1}" style="width:56px" id="s-${PK.esc(it.itemId)}" ${none ? "disabled" : ""}>
        <button class="btn alt" data-sellmax="${PK.esc(it.itemId)}" title="ใส่จำนวนมากที่สุดที่ขายได้" ${off ? "disabled" : ""}>สูงสุด</button>
        <button class="btn" data-sell="${PK.esc(it.itemId)}" ${off ? "disabled" : ""}>ขาย</button>
      </div>
    </div>`;
  }).join("");
}
// v1.6.0 จำนวนมากที่สุดที่ซื้อ/ขายได้ (กดแล้วแค่ใส่เลข ยังไม่ซื้อ/ขาย)
function buyMax(it) {
  const caps = [Math.max(0, (it.maxStack || Infinity) - (it.owned || 0))];
  if (it.limited) caps.push(Math.max(0, it.qty || 0));
  if (it.price > 0) caps.push(Math.floor((Number(data.money) || 0) / it.price));
  if (it.weight > 0 && data.maxWeight > 0) caps.push(Math.floor(Math.max(0, data.maxWeight - data.weight) / it.weight));
  const n = Math.min(...caps);
  return Number.isFinite(n) ? n : 999;
}
function sellMax(it) {
  const n = Math.max(0, it.owned || 0);
  return it.left !== null && it.left !== undefined ? Math.min(n, it.left) : n;
}

function render() {
  if (!data) return;
  data.stock = data.stock || []; data.buy = data.buy || [];
  // ร้านที่ไม่รับซื้อ ไม่ต้องมีแท็บ · ร้านที่รับซื้ออย่างเดียว เปิดแท็บขายให้เลย
  $("tabs").style.display = data.buy.length && data.stock.length ? "" : "none";   // v2.0.0 มีทั้งซื้อและขายถึงจะขึ้นแท็บ
  if (!data.buy.length) tab = "buy";
  else if (!data.stock.length) tab = "sell";
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  $("title").textContent = data.name;
  $("money").textContent = `💰 ${data.money} ${data.currency}`;
  $("weight").textContent = `⚖️ ${data.weight} / ${data.maxWeight}`;
  $("grid").innerHTML = tab === "sell" ? renderSell() : renderBuy();
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || !data) return;
  if (b.closest("#dlg")) { $("dlg").classList.remove("show"); return; }
  if (b.dataset.tab) { tab = b.dataset.tab; render(); return; }
  if (b.dataset.buy) {
    const qty = Math.max(1, parseInt($(`q-${b.dataset.buy}`).value, 10) || 1);
    PK.send("pk:buy", { shopId: data.id, itemId: b.dataset.buy, qty });
    return;
  }
  if (b.dataset.sell) {
    const qty = Math.max(1, parseInt($(`s-${b.dataset.sell}`).value, 10) || 1);
    PK.send("pk:sell", { shopId: data.id, itemId: b.dataset.sell, qty });
    return;
  }
  if (b.dataset.buymax) {
    const it = data.stock.find((x) => x.itemId === b.dataset.buymax);
    if (it) $(`q-${it.itemId}`).value = Math.max(1, buyMax(it));
    return;
  }
  if (b.dataset.sellmax) {
    const it = data.buy.find((x) => x.itemId === b.dataset.sellmax);
    if (it) $(`s-${it.itemId}`).value = Math.max(1, sellMax(it));
  }
});

PK.on("pk:data", (d) => { data = d; render(); });
PK.on("pk:msg", (d) => d && PK.toast(d.msg, d.ok !== false));
PK.on("pk:alert", (d) => {
  if (!d) return;
  $("dlg-box").innerHTML = `<b style="color:#fca5a5">${PK.esc(d.title)}</b><div>${PK.esc(d.text)}</div><div class="row" style="justify-content:flex-end"><button class="btn">ตกลง</button></div>`;
  $("dlg").classList.add("show");
});
PK.ready();
