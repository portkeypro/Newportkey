// ริบบิ้นประกาศจากอาจารย์ใหญ่ 1 หน้า (ใช้ทั้งบนจอผู้เล่นและตัวอย่างในหน้าแอดมิน) · คืนข้อความที่เหลือสำหรับหน้าถัดไป
(function (root) {
  const C = root.NoteCore;
  // st = [[จำนวนตัว, น้ำหนัก, เอียง, สี, ขนาด]] → ตัวอักษรทีละช่วงตั้งแต่ตำแหน่ง from
  function rich(el, text, st, from) {
    el.replaceChildren();
    if (!st) { el.textContent = text; return; }
    let at = 0; const a = from || 0, b = a + text.length;
    const put = (s, r) => { if (!s) return; const e = document.createElement("i"); e.textContent = s; e.style.cssText = C.runCss(r); el.append(e); };
    for (const r of st) { const s = Math.max(a, at), e = Math.min(b, at + r[0]); if (e > s) put(text.slice(s - a, e - a), r); at += r[0]; }
    if (at < b) put(text.slice(Math.max(a, at) - a), [0, "", 0, ""]);
  }
  function page(B, text, st, from, base) {
    const p = base || "note/";
    B.innerHTML = `<b class="cap">ประกาศจากอาจารย์ใหญ่</b><div class="rb"><img class="rm" src="${p}band.png" alt=""><img class="rl" src="${p}left.png" alt=""><img class="rr" src="${p}right.png" alt=""><div class="rt"><span></span></div></div>`;
    B.style.display = "block";
    const R = B.querySelector(".rt"), q = R.querySelector("span");
    const fits = (x, max) => { rich(q, x, st, from); return q.offsetHeight <= max; };
    // มีตัวใหญ่ในแผ่น = ให้ใช้ที่ว่างบนล่างของริบบิ้นได้ ตัวริบบิ้นสูงเท่าเดิม
    const a = from || 0, z = a + text.length; let at = 0, big = false; for (const r of st || []) { if (r[4] && at < z && at + r[0] > a) big = true; at += r[0]; }
    const [H1, H2, H3] = big ? [43, 61, 77] : [28, 42, 62];
    if (fits(text, H1)) return "";
    R.classList.add("two"); if (fits(text, H2)) return "";
    R.classList.add("three"); if (fits(text, H3)) return "";
    const w = [...new Intl.Segmenter("th", { granularity: "word" }).segment(text)].map((o) => o.segment);
    let n = w.length;
    while (n > 1 && !fits(w.slice(0, n).join(""), H3)) n--;
    // ตัดหน้าตรงที่แอดมินกด Enter ก่อน ไม่มีค่อยตัดตรงช่องว่าง
    if (!(w[n] || "").startsWith("\n") && !w[n - 1].endsWith("\n")) { const nl = w.lastIndexOf("\n", n - 1), sp = w.lastIndexOf(" ", n - 1); if (nl > 0) n = nl; else if (sp > n * 0.5) n = sp; }
    fits(w.slice(0, n).join(""), H3);
    return w.slice(n).join("");
  }
  // แบ่งทั้งข้อความเป็นหน้า [{text, from}]
  function pages(B, text, st, base) {
    const out = []; let from = 0, t = text;
    while (t && out.length < 12) {
      const lead = t.length - t.trimStart().length; from += lead; t = t.trimStart(); if (!t) break;
      const rest = page(B, t, st, from, base), len = t.length - rest.length;
      out.push({ text: t.slice(0, len), from }); from += len; t = rest;
    }
    return out;
  }
  root.NoteRibbon = { rich, page, pages };
})(globalThis);
