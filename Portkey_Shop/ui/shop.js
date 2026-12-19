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
        <button class="btn" data-buy="${PK.esc(it.itemId)}" ${out || full ? "disabled" : ""}>${out ? "หมด" : full ? "เต็ม" : "ซื้อ"}</button>
      </div>
    </div>`;
  }).join("");
}

function renderSell() {
  const list = data.buy.filter((it) => it.owned > 0);
  if (!list.length) return `<div class="muted">ในกระเป๋ายังไม่มีของที่ร้านนี้รับซื้อ</div>`
    + `<div class="muted" style="margin-top:6px">ร้านรับซื้อ: ${data.buy.map((it) => `${PK.esc(it.label)} (${it.price} ${PK.esc(data.currency)})`).join(" · ")}</div>`;
  return list.map((it) => `
    <div class="card">
      ${PK.iconHtml(it)}
      <b>${PK.esc(it.label)}</b>
      <span class="sellp">รับซื้อชิ้นละ ${it.price} ${PK.esc(data.currency)}</span>
      <div class="desc">${PK.esc(it.desc || "")}</div>
      <span class="muted">มีอยู่ ${it.owned} ชิ้น${it.left !== null && it.left !== undefined ? ` · วันนี้ขายได้อีก ${it.left} ชิ้น` : ""}</span>
      <div class="row" style="justify-content:center">
        <input type="number" min="1" max="${it.owned}" value="1" style="width:56px" id="s-${PK.esc(it.itemId)}">
        <button class="btn" data-sell="${PK.esc(it.itemId)}" ${it.left === 0 ? "disabled" : ""}>ขาย</button>
        <button class="btn alt" data-sellall="${PK.esc(it.itemId)}" title="ขายทั้งหมดที่ขายได้" ${it.left === 0 ? "disabled" : ""}>ทั้งหมด</button>
      </div>
    </div>`).join("");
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
  if (b.dataset.sellall) {
    const it = data.buy.find((x) => x.itemId === b.dataset.sellall);
    if (it && it.owned > 0) PK.send("pk:sell", { shopId: data.id, itemId: it.itemId, qty: "all" });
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
