// sixski-hud v3.1.0: วาดหลอด (พลังชีวิต มานา อาหาร น้ำ) และตราบ้านลงบน canvas
// ภาพอยู่ใน art/<บ้าน>.js โหลดเฉพาะบ้านของตัวละคร · T = นาฬิกาของความพลิ้ว (วินาที) · amp = ความแรง (0 = ภาพนิ่ง)
window.SXBARS = (() => {
  const SIZE = { logo: [180, 139], hp: [498, 52], mp: [498, 52], food: [348, 52], water: [348, 52] };
  const R = Math.round;
  // ---------- ภาพ ----------
  const art = {}; // บ้าน → { img, ok }
  function load(h, cb) {
    const a = art[h] = art[h] || { img: {}, ok: false, tries: 0, busy: false, retryAt: 0 };
    if (a.ok) return a.img;
    if (a.busy || a.tries >= 5 || performance.now() < a.retryAt) return null;
    a.busy = true; a.tries++;
    const fail = (why) => { a.busy = false; a.retryAt = performance.now() + 3000; console.error(`[sixski-hud] art ${h}: ${why}`); if (a.tries === 1 || a.tries === 5) window.dispatchEvent(new ErrorEvent("error", { message: `HUD pictures (${h}) not loaded: ${why}` })); };
    const decode = () => Promise.all(Object.entries(window.SXART[h]).map(([k, src]) => new Promise((ok, no) => {
      const m = new Image(); m.onload = () => { a.img[k] = m; ok(); }; m.onerror = () => no(new Error(`bad picture ${k}`)); m.src = src;
    }))).then(() => { a.ok = true; a.busy = false; delete window.SXART[h]; cb(); }).catch((e) => fail(e.message));
    if (window.SXART && window.SXART[h]) decode();
    else {
      const s = document.createElement("script");
      s.src = `art/${h}.js?v=3.1.0`; s.onload = () => { s.remove(); window.SXART && window.SXART[h] ? decode() : fail("empty file"); }; s.onerror = () => { s.remove(); fail("file not found"); };
      document.head.appendChild(s);
    }
    return null;
  }

  // ---------- เครื่องมือวาด ----------
  let T = 0;
  const scr = [0, 1].map(() => document.createElement("canvas"));
  // หัวท้ายคงรูป ยืดเฉพาะตรงกลาง
  function slice(c, m, l, r, x, y, w, h) {
    const k = m.height / h; let a = l, b = r;
    if (w < a + b + 1) { const f = w / (a + b + 1); a *= f; b *= f; }
    c.drawImage(m, 0, 0, l * k, m.height, x, y, a, h);
    c.drawImage(m, l * k, 0, m.width - (l + r) * k, m.height, x + a - .3, y, w - a - b + .6, h);
    c.drawImage(m, m.width - r * k, 0, r * k, m.height, x + w - b, y, b, h);
  }
  // หลอดปลายแหลม
  function arrow(c, x, y, w, h, t) { t = Math.min(t, w); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w - t, y); c.lineTo(x + w, y + h / 2); c.lineTo(x + w - t, y + h); c.lineTo(x, y + h); c.closePath(); }
  // คลื่นวิ่งตามแนวนอน: เลื่อนภาพทีละแถบขึ้นลง
  function waveX(c, m, x, y, w, h, fy, n) { const N = Math.ceil(w / n), s = m.width / N; for (let q = 0; q < N; q++) c.drawImage(m, q * s, 0, s, m.height, x + q * w / N, y + fy(q / N), w / N + .35, h); }
  // เปลวไฟ: แถวส่ายซ้ายขวา (บนแรงกว่า) แล้วคอลัมน์ไหวขึ้นลง
  function flame(c, m, x, y, w, h, a, ph, al) {
    const k = Math.min(1, c.getTransform().a * w / m.width), mw = Math.max(1, R(m.width * k)), mh = Math.max(1, R(m.height * k)), [p, q] = scr;
    for (const z of scr) { z.width = mw; z.height = mh; }
    const pc = p.getContext("2d"), qc = q.getContext("2d"), A = a * mw * .02;
    for (let r = 0; r < mh; r++) { const f = r / mh, d = A * (1.25 - .6 * f) * 1.15 * (Math.sin(f * 7 + T * 1.6 + ph) + .3 * Math.sin(f * 13 + T * 2.3 + ph * 2)); pc.drawImage(m, 0, r / k, m.width, 1 / k, d, r, mw, 1); }
    for (let r = 0; r < mw; r++) { const f = r / mw, d = A * .99 * (Math.sin(f * 8 - T * 1.4 + ph) + .25 * Math.sin(f * 14 + T * 2.1)); qc.drawImage(p, r, 0, 1, mh, r, d, 1, mh); }
    c.save(); c.globalAlpha = al; c.drawImage(q, x, y, w, h); c.restore();
  }
  const TINT = { g: "255,150,70", r: "130,190,255", s: "120,255,200", h: "255,205,100", n: "255,205,120" };
  // สะเก็ดลอยขึ้น
  function sparks(c, x, y, w, h, n, col, sz) {
    for (let j = 0; j < n; j++) {
      const s = (j * .618) % 1, v = .09 + .07 * ((j * .37) % 1), f = (T * v + s) % 1, px = x + w * (((j * .754 + .06 * Math.sin(T * .9 + j)) % 1 + 1) % 1);
      c.beginPath(); c.arc(px + Math.sin(T * 1.1 + j * 2) * w * .012, y + h * (1 - f), sz * (.6 + .5 * ((j * .29) % 1)), 0, 7);
      c.fillStyle = `rgba(${col},${Math.sin(f * Math.PI) * .9})`; c.fill();
    }
  }
  // ผ้า: จุดสีนอกส่วนนิ่ง (แผนที่ M) เลื่อนตามคลื่น พร้อมแสงเงาบนรอยพับ
  const cl = {};
  function cloth(I, hs, w) {
    const key = hs + w; if (cl.key === key) return cl;
    const h = R(w * I.K.height / I.K.width);
    const g = (m) => { const z = document.createElement("canvas"); z.width = w; z.height = h; const x = z.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(m, 0, 0, w, h); return [z, x, x.getImageData(0, 0, w, h)]; };
    const [z, x, s] = g(I.K), m = g(I.M)[2], pts = [];
    for (let q = 0; q < w * h; q++) if (m.data[q * 4] > 10) pts.push(q);
    Object.assign(cl, { key, z, x, w, h, src: s.data, m: m.data, pts: Int32Array.from(pts), out: x.createImageData(w, h) });
    cl.out.data.set(s.data); return cl;
  }
  function sway(o, a) {
    const { w, h, src: s, m, pts } = o, d = o.out.data, u = 460 / w, A0 = a * (6.4 + .9 * Math.sin(T * .45)) / u / 255;
    for (let n = 0; n < pts.length; n++) {
      const q = pts[n], x = q % w, y = (q - x) / w, X = x * u, Y = y * u, am = m[q * 4] * A0, p1 = X * .021 + Y * .015 - T * 1.45, p2 = X * .014 - Y * .021 - T * 1.05 + 1.3, s1 = Math.sin(p1);
      let sx = x + am * (.75 * Math.sin(p2) + .2 * s1), sy = y + am * (s1 + .2 * Math.sin(p2));
      sx = sx < 0 ? 0 : sx > w - 1.01 ? w - 1.01 : sx; sy = sy < 0 ? 0 : sy > h - 1.01 ? h - 1.01 : sy;
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, i0 = (y0 * w + x0) * 4, i1 = i0 + 4, i2 = i0 + w * 4, i3 = i2 + 4;
      const w0 = (1 - fx) * (1 - fy) * s[i0 + 3], w1 = fx * (1 - fy) * s[i1 + 3], w2 = (1 - fx) * fy * s[i2 + 3], w3 = fx * fy * s[i3 + 3], al = w0 + w1 + w2 + w3, k = q * 4;
      if (al < 1) { d[k + 3] = 0; continue; }
      const li = (1 + .2 * Math.min(1.5, a) * m[k] / 255 * Math.cos(p1)) / al;
      d[k] = (s[i0] * w0 + s[i1] * w1 + s[i2] * w2 + s[i3] * w3) * li;
      d[k + 1] = (s[i0 + 1] * w0 + s[i1 + 1] * w1 + s[i2 + 1] * w2 + s[i3 + 1] * w3) * li;
      d[k + 2] = (s[i0 + 2] * w0 + s[i1 + 2] * w1 + s[i2 + 2] * w2 + s[i3 + 2] * w3) * li;
      d[k + 3] = al;
    }
    o.x.putImageData(o.out, 0, 0);
  }
  // แสงวาบผ่านตรา
  function sweep(c, m, x, y, w, h) {
    const g = ((T * .13) % 1) * 2.4 - .7, p = scr[0]; p.width = Math.max(1, R(m.width / 2)); p.height = Math.max(1, R(m.height / 2));
    const q = p.getContext("2d"); q.drawImage(m, 0, 0, p.width, p.height); q.globalCompositeOperation = "source-in";
    const l = q.createLinearGradient(p.width * (g - .16), 0, p.width * (g + .16), p.height * .35);
    l.addColorStop(0, "rgba(255,255,255,0)"); l.addColorStop(.5, "rgba(255,245,215,.32)"); l.addColorStop(1, "rgba(255,255,255,0)");
    q.fillStyle = l; q.fillRect(0, 0, p.width, p.height);
    c.save(); c.globalCompositeOperation = "lighter"; c.drawImage(p, x, y, w, h); c.restore();
  }
  // แสงไหลในหลอด
  function flow(c, x, y, w, full, h, col, a, ph) {
    c.save(); c.globalCompositeOperation = "lighter";
    for (let j = 0; j < 3; j++) {
      const f = ((T * (.075 + .025 * j) + j * .37 + ph) % 1) * 1.3 - .15, px = x + f * full, r = full * (.09 + .03 * j), g = c.createLinearGradient(px - r, 0, px + r, 0);
      g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.5, `rgba(${col},${.3 * Math.min(1.4, a)})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.fillRect(px - r, y, r * 2, h);
    }
    c.lineWidth = 1.1;
    for (let j = 0; j < 2; j++) {
      c.beginPath(); for (let q = 0; q <= w; q += 2) c.lineTo(x + q, y + h / 2 + h * .27 * Math.sin(q * .024 * (j ? 1.35 : 1) - T * (1.15 + j * .35) + j * 2 + ph) * Math.sin(q * .009 + T * .4 + j));
      c.strokeStyle = `rgba(${col},${.42 * Math.min(1.3, a)})`; c.stroke();
    }
    c.restore(); sparks(c, x + 4, y + 2, Math.max(1, w - 8), h - 3, Math.min(14, R(w / 26)), col, h / 30);
  }

  // ---------- ตรา ----------
  function logo(c, I, hs, look, a) {
    const [W, H] = SIZE.logo;
    if (hs === "n") { // ตรารวม 4 บ้าน ใช้ทั้ง 2 แบบ
      const h = W * I.C.height / I.C.width, z = H / h;
      c.save(); c.translate(W * (1 - z) / 2, 0); c.scale(z, z); c.drawImage(I.C, 0, 0, W, h);
      if (!a) { c.drawImage(I.N, 0, 0, W, h); c.restore(); return; }
      c.save(); c.globalCompositeOperation = "lighter";
      flame(c, I.W, 0, 0, W, h, a * .75, 0, .55 + .2 * Math.sin(T * 1.4)); flame(c, I.W, 0, 0, W, h, a * .75, 2.4, .4 + .2 * Math.sin(T * 1.1 + 1));
      const q = c.createRadialGradient(90.5, 102, 1, 90.5, 102, 24); q.addColorStop(0, `rgba(255,200,90,${.28 + .18 * Math.sin(T * 2)})`); q.addColorStop(1, "rgba(255,200,90,0)");
      c.fillStyle = q; c.fillRect(60, 72, 61, 60); c.restore();
      waveX(c, I.N, 0, 0, W, h, (f) => a * (.35 + 3.4 * Math.abs(f - .5)) * 1.5 * Math.sin(f * 6 - T * 1.4), 1);
      sparks(c, 46, 4, 88, 46, 9, TINT.n, .8); c.restore(); return;
    }
    if (look === "flame") {
      if (a) { flame(c, I.W, 0, 0, W, H, a, 0, 1); c.save(); c.globalCompositeOperation = "lighter"; flame(c, I.W, 0, 0, W, H, a * 1.5, 2.2, .35 + .2 * Math.sin(T * 1.5)); c.restore(); } else c.drawImage(I.W, 0, 0, W, H);
      c.drawImage(I.C, 0, 0, W, H);
      if (a) { sweep(c, I.C, 0, 0, W, H); sparks(c, 12, 6, W - 24, H - 14, 12, TINT[hs], .9); }
      return;
    }
    const k = Math.min(W / I.K.width, H / I.K.height), w = I.K.width * k, h = I.K.height * k, x = (W - w) / 2, y = (H - h) / 2;
    if (!a) return c.drawImage(I.K, x, y, w, h);
    const o = cloth(I, hs, Math.min(420, Math.max(60, R(w * c.getTransform().a))));
    sway(o, a); c.drawImage(o.z, x, y, w, h); sweep(c, o.z, x, y, w, h); sparks(c, x + 6, y + 4, w - 12, h - 10, 8, TINT[hs], .7);
  }

  // ---------- หลอด ----------
  const LEFT = { g: 165, r: 178, s: 212, h: 172, n: 202 }; // ความกว้างหัวหลอดที่ห้ามยืด (ลายสัตว์)
  const CY = { hp: { g: 26, r: 26, s: 26, h: 26, n: 26 }, mp: { g: 26, r: 25, s: 26, h: 26, n: 26 } }; // แนวกลางช่องในกรอบ
  const topOf = (i, hs) => CY[i][hs] - 16;
  const FLOW = { hp: "255,150,90", mp: "150,235,255", food: "255,225,130", water: "160,235,255" };
  const numAt = (i, w, hs) => (i === "hp" || i === "mp" ? { x: w - 75, y: topOf(i, hs) + 16.5, fs: 20 } : { x: w - 36, y: 26, fs: 15 });
  // v3.0.1 เต็ม = สีถึงปลายหลอด (เดิมหยุดก่อนตัวเลข เลือดเต็มแล้วดูเหมือนไม่เต็ม) · ตัวเลขทับบนสี
  function big(c, I, i, hs, W, v, a) {
    const y = topOf(i, hs), full = Math.max(1, W - 40), T_ = I[`${i}T`], end = hs === "n" ? 60 : 70;
    c.drawImage(I[`${i}B`], 20, y, W - 40, 32);
    const w = Math.max(0, full * v + (v > 0 ? a * 1.6 * Math.sin(T * 1.2 + (i === "mp" ? 1 : 0)) : 0)), tip = 9 + a * 1.6 * Math.sin(T * 1.5);
    if (w > 1) {
      c.save(); arrow(c, 20, y, w, 32, tip); c.clip();
      if (a) { // ลายในหลอดพลิ้วเหมือนผ้า
        const K = 2, t = scr[0], o = i === "hp" ? 1.5 : 2.4; t.width = Math.max(1, R(full * K)); t.height = 32 * K;
        const q = t.getContext("2d"); q.setTransform(K, 0, 0, K, 0, 0);
        if (i === "hp") slice(q, T_, LEFT[hs], end, 0, 0, full, 32); else q.drawImage(T_, 0, 0, full, 32);
        waveX(c, t, 20, y - o * a - .5, full, 33 + 2 * o * a, (f) => a * o * Math.sin(f * full * .026 - T * 1.5) * (.8 + .2 * Math.sin(f * 5 + T * .5)), 1);
        flow(c, 20, y, w, full, 32, FLOW[i], a, i === "hp" ? 0 : .5);
      } else if (i === "hp") slice(c, T_, LEFT[hs], end, 20, y, full, 32); else c.drawImage(T_, 20, y, full, 32);
      const g = c.createLinearGradient(20 + w - 26, 0, 20 + w, 0), q = i === "hp" ? "255,170,130" : "150,235,255";
      g.addColorStop(0, `rgba(${q},0)`); g.addColorStop(1, `rgba(${q},${i === "hp" ? .45 : .8})`); c.fillStyle = g; c.fillRect(20, y, w, 32);
      arrow(c, 10, y - 2, w + 10, 36, tip + 1); c.strokeStyle = `rgba(${q},.9)`; c.lineWidth = 1.6; c.stroke(); c.restore();
    }
    slice(c, I[`${i}F`], 46, 46, 0, 0, W, 52);
  }
  function small(c, I, i, hs, W, v, a) {
    c.drawImage(I[`${i}B`], 42, 16, W - 61, 20);
    const w = Math.max(0, (W - 60.6) * v + (v > 0 ? a * Math.sin(T * 1.1 + (i === "food" ? 0 : 2)) : 0)), T_ = I[`${i}T`], fw = Math.max(W - 60, 200);
    if (w > 1) {
      c.save(); arrow(c, 46, 16, w, 20, 6); c.clip();
      if (a) { waveX(c, T_, 46, 16 - 1.5 * a, fw, 20 + 3 * a, (q) => a * 1.4 * Math.sin(q * fw * .032 - T * 1.4), 1); flow(c, 46, 16, w, W - 60, 20, hs === "s" && i === "water" ? "150,255,215" : FLOW[i], a * .8, i === "food" ? .2 : .7); } else c.drawImage(T_, 46, 16, fw, 20);
      const g = c.createLinearGradient(46 + w - 14, 0, 46 + w, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,235,.65)");
      c.fillStyle = g; c.fillRect(46, 16, w, 20); c.restore();
    }
    c.save(); c.beginPath(); c.rect(44, 0, W, 52); c.clip(); slice(c, I[`${i}F`], 70, 34, 0, 0, W, 52); c.restore();
    c.drawImage(I[`${i}I`], 0, 0, 56, 52);
  }
  // ภาพยังไม่มา: หลอดสีล้วน ผู้เล่นยังเห็นค่า
  const PLAIN = { hp: "#b3261e", mp: "#2a62b8", food: "#c98a1b", water: "#2f8fb0" };
  function plain(c, i, W, v) { const s = i === "food" || i === "water", x = s ? 46 : 20, w = s ? W - 60.6 : W - 40; c.fillStyle = "rgba(12,9,7,.7)"; c.fillRect(x, s ? 16 : 10, W - x - 14, s ? 20 : 32); c.fillStyle = PLAIN[i]; c.fillRect(x, s ? 16 : 10, Math.max(0, w * v), s ? 20 : 32); }

  // o = { house, look, amp, T, pct (0-1), len, scale, dpr, ready }
  function draw(cv, i, o) {
    T = o.T;
    const [bw, bh] = SIZE[i], W = bw * (i === "logo" ? 1 : o.len), k = Math.max(.2, o.scale * o.dpr), nw = Math.max(1, R(W * k)), nh = Math.max(1, R(bh * k)), c = cv.getContext("2d");
    if (cv.width !== nw || cv.height !== nh) { cv.width = nw; cv.height = nh; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, nw, nh); c.setTransform(nw / W, 0, 0, nh / bh, 0, 0); c.imageSmoothingQuality = "high";
    const I = load(o.house, o.ready);
    if (!I) { if (i !== "logo") plain(c, i, W, o.pct); return; }
    if (i === "logo") logo(c, I, o.house, o.look, o.amp);
    else (i === "hp" || i === "mp" ? big : small)(c, I, i, o.house, W, o.pct, o.amp);
  }
  return { SIZE, draw, numAt, loaded: (h) => !!(art[h] && art[h].ok) };
})();
