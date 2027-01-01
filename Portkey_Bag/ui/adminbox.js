// =====================================================================
// Portkey_Bag v2.34.0: หน้า "กล่องแอดมิน" ในเมนู ADMIN (ประวัติ + ของในกล่อง + ทำลายทั้งกล่อง)
// ย้ายของเข้าออกกล่อง ทำที่หน้าต่าง ดูกระเป๋า ของหน้าผู้เล่น (sixski-admin 1.34.0)
// =====================================================================
(() => {
  const SX = window.SX; if (!SX) return;
  const { esc } = SX, ID = "adminbox", KIND = { in: "เก็บเข้ากล่อง", out: "ให้ผู้เล่น", burn: "ทำลาย" };
  let tab = "log", q = "", kind = "";
  const data = () => SX.S.extData[ID] || null;
  const url = (p) => (/^(https?:|fw:|\/|data:)/.test(p) ? p : `/Portkey_Bag/ui/${p}`);
  const pic = (x) => `<span class="bagbx-pic">${x.image ? `<img src="${esc(url(x.image))}" alt="" loading="lazy" data-bagbx-fb="${esc(x.icon || "📦")}">` : esc(x.icon || "📦")}</span>`;
  document.addEventListener("error", (e) => { const i = e.target; if (i && i.dataset && i.dataset.bagbxFb !== undefined) i.replaceWith(document.createTextNode(i.dataset.bagbxFb)); }, true);
  const two = (n) => String(n).padStart(2, "0");
  const when = (t) => { const d = new Date(t), now = new Date(), hm = `${two(d.getHours())}:${two(d.getMinutes())}`; return d.toDateString() === now.toDateString() ? hm : `${two(d.getDate())}/${two(d.getMonth() + 1)} ${hm}`; };
  const num = (n) => Number(n || 0).toLocaleString("en-US");

  function logRows(d) {
    const s = q.trim().toLowerCase();
    const l = d.log.filter((x) => (!kind || x.k === kind) && (!s || `${x.by} ${x.to || ""} ${x.label || ""} ${x.what || ""}`.toLowerCase().includes(s)));
    return l.slice(0, 200).map((x) => `<div class="bagbx-log"><span class="mu">${when(x.t)}</span><span>${esc(x.by)}</span><span><em class="k-${esc(x.k)}">${KIND[x.k] || ""}</em></span>${x.k === "burn"
      ? `<b class="bagbx-wide" title="${esc(x.what || "")}">ทั้งกล่อง รวม ${num(x.n)} ชิ้น<small>${esc(x.what || "")}</small></b>`
      : `<b>${pic(x)}${esc(x.label || x.id)} ×${num(x.n)}</b><span class="mu">${x.k === "in" ? "จาก" : "แก่"} ${x.sid ? `[${esc(x.sid)}] ` : ""}${esc(x.to || "-")}</span>`}</div>`).join("") || `<div class="empty">${s || kind ? "ไม่พบรายการ" : "ยังไม่มีประวัติ"}</div>`;
  }
  function itemCells(d) {
    const s = q.trim().toLowerCase(), l = d.items.filter((x) => !s || `${x.label} ${x.id}`.toLowerCase().includes(s));
    return l.map((x) => `<div class="bagbx-it" title="${esc(x.id)}">${pic(x)}<small>${esc(x.label)}</small><i>${num(x.count)}</i></div>`).join("") || `<div class="empty bagbx-all">${s ? "ไม่พบไอเท็ม" : "กล่องว่าง · เก็บของเข้ากล่องได้ที่หน้า ผู้เล่น › ดูกระเป๋า"}</div>`;
  }
  const body = (d) => (tab === "log" ? logRows(d) : `<div class="bagbx-grid">${itemCells(d)}</div>`);

  SX.registerPage(ID, {
    data: () => true,   // ข้อมูลใหม่มา = วาดใหม่
    render() {
      const d = data(); if (!d) return `<div class="empty">กำลังโหลด…</div>`;
      const t = (v, l) => `<button class="${tab === v ? "on" : ""}" data-bagbx="tab:${v}">${l}</button>`, c = (v, l) => `<button class="${kind === v ? "on" : ""}" data-bagbx="kind:${v}">${l}</button>`;
      return `<div class="tabs">${t("log", "📋 ประวัติ")}${t("items", `📦 ของในกล่อง (${d.items.length})`)}</div>
        <div class="bagbx-bar"><input id="bagbx-q" class="in" data-keep="no" autocomplete="off" placeholder="${tab === "log" ? "🔍 ชื่อแอดมิน ผู้เล่น หรือไอเท็ม" : "🔍 ค้นหาไอเท็ม"}" value="${esc(q)}">${tab === "log" ? c("", "ทั้งหมด") + c("in", "เก็บเข้ากล่อง") + c("out", "ให้ผู้เล่น") : d.head && d.items.length ? '<button class="burn" data-bagbx="burn">🔥 ทำลายทั้งกล่อง</button>' : ""}</div><div id="bagbx-body">${body(d)}</div>`;
    },
    click(e) {
      const b = e.target.closest("[data-bagbx]"); if (!b) return false;
      const k = b.dataset.bagbx.split(":")[0], v = b.dataset.bagbx.slice(k.length + 1), d = data();
      if (k === "tab") { tab = v; q = ""; SX.renderAll(); }
      if (k === "kind") { kind = v; SX.renderAll(); }
      if (k === "burn" && d) {
        const n = d.items.reduce((s, x) => s + x.count, 0);
        SX.openSheet(`<h4>ทำลายของทั้งกล่อง?</h4><div class="bagbx-warn">ของ ${d.items.length} ชนิด รวม ${num(n)} ชิ้น จะหายถาวร เอาคืนไม่ได้</div><div class="mu">พิมพ์คำว่า <b>ทำลาย</b> เพื่อยืนยัน</div><input id="bagbx-word" class="in" data-keep="no" autocomplete="off"><div class="bagbx-end"><button class="btn" data-cancel>ยกเลิก</button><button class="btn danger" data-ok>🔥 ทำลายทั้งกล่อง</button></div>`, () => {
          const el = document.getElementById("bagbx-word"), word = el.value.trim();
          if (word !== "ทำลาย") { el.classList.add("bad"); el.focus(); return false; }
          SX.act(ID, "burn", { word });
        });
        const el = document.getElementById("bagbx-word"); if (el) el.focus();
      }
      return true;
    },
    input(e) { if (e.target.id !== "bagbx-q") return false; q = e.target.value; const d = data(), el = document.getElementById("bagbx-body"); if (d && el) el.innerHTML = body(d); return true; },
  });
})();
