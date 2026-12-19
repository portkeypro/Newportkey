// หน้าร้านค้า: ซื้อของ / ขายของให้ร้าน (v1.5.0) · เซิร์ฟเวอร์ตรวจเงิน ระยะ น้ำหนัก สต็อก และจำนวนต่อวันเอง
let data = null, tab = "buy";
const $ = (id) => document.getElementById(id);

function buyCards() {
  if (!data.stock.length) return `<div class="muted">ร้านนี้ไม่มีของขาย</div>`;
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
function sellCards() {
  const list = data.buyback || [];
  if (!list.length) return `<div class="muted">ร้านนี้ไม่รับซื้อของ</div>`;
  return list.map((it) => {
    const none = it.have <= 0, capped = it.left === 0;
    const can = Math.min(it.have, it.left == null ? it.have : it.left);
    return `
    <div class="card">
      ${PK.iconHtml(it)}
      <b>${PK.esc(it.label)}</b>
      <span>รับซื้อ ${it.price} ${PK.esc(data.currency)}</span>
      <div class="desc">${PK.esc(it.desc || "")}</div>
      <span class="muted">มีอยู่ ${it.have}${it.left != null ? ` · ขายได้อีกวันนี้ ${it.left}/${it.dayLimit}` : ""}</span>
      <div class="row" style="justify-content:center">
        <input type="number" min="1" value="1" style="width:56px" id="s-${PK.esc(it.itemId)}">
        <button class="btn" data-sell="${PK.esc(it.itemId)}" ${none || capped ? "disabled" : ""}>${none ? "ไม่มี" : capped ? "ครบวันนี้" : "ขาย"}</button>
      </div>
      <button class="btn alt" data-sellall="${PK.esc(it.itemId)}" ${none || capped ? "disabled" : ""}>ขายทั้งหมด${can > 0 ? ` (${can} = ${can * it.price})` : ""}</button>
    </div>`;
  }).join("");
}
function render() {
  if (!data) return;
  $("title").textContent = data.name;
  $("money").textContent = `💰 ${data.money} ${data.currency}`;
  $("weight").textContent = `⚖️ ${data.weight} / ${data.maxWeight}`;
  const hasBuy = data.stock.length > 0, hasSell = (data.buyback || []).length > 0;
  if (!hasBuy && hasSell) tab = "sell";
  if (!hasSell) tab = "buy";
  $("tabs").hidden = !(hasBuy && hasSell);
  for (const b of $("tabs").querySelectorAll("button")) b.classList.toggle("on", b.dataset.tab === tab);
  $("grid").innerHTML = tab === "sell" ? sellCards() : buyCards();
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
  if (b.dataset.sellall) PK.send("pk:sell", { shopId: data.id, itemId: b.dataset.sellall, qty: "all" });
});

PK.on("pk:data", (d) => { data = d; render(); });
PK.on("pk:msg", (d) => d && PK.toast(d.msg, d.ok !== false));
PK.on("pk:alert", (d) => {
  if (!d) return;
  $("dlg-box").innerHTML = `<b style="color:#fca5a5">${PK.esc(d.title)}</b><div>${PK.esc(d.text)}</div><div class="row" style="justify-content:flex-end"><button class="btn">ตกลง</button></div>`;
  $("dlg").classList.add("show");
});
PK.ready();
