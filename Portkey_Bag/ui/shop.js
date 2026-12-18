// หน้าร้านค้า: ซื้อของ (เซิร์ฟเวอร์ตรวจเงิน ระยะ น้ำหนัก และสต็อกเอง)
let data = null;
const $ = (id) => document.getElementById(id);

function render() {
  if (!data) return;
  $("title").textContent = data.name;
  $("money").textContent = `💰 ${data.money} ${data.currency}`;
  $("weight").textContent = `⚖️ ${data.weight} / ${data.maxWeight}`;
  if (!data.stock.length) { $("grid").innerHTML = `<div class="muted">ร้านนี้ยังไม่มีสินค้า</div>`; return; }
  $("grid").innerHTML = data.stock.map((it) => {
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

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || !data) return;
  if (b.closest("#dlg")) { $("dlg").classList.remove("show"); return; }
  if (!b.dataset.buy) return;
  const qty = Math.max(1, parseInt($(`q-${b.dataset.buy}`).value, 10) || 1);
  PK.send("pk:buy", { shopId: data.id, itemId: b.dataset.buy, qty });
});

PK.on("pk:data", (d) => { data = d; render(); });
PK.on("pk:msg", (d) => d && PK.toast(d.msg, d.ok !== false));
PK.on("pk:alert", (d) => {
  if (!d) return;
  $("dlg-box").innerHTML = `<b style="color:#fca5a5">${PK.esc(d.title)}</b><div>${PK.esc(d.text)}</div><div class="row" style="justify-content:flex-end"><button class="btn">ตกลง</button></div>`;
  $("dlg").classList.add("show");
});
PK.ready();
