// =====================================================================
// Portkey_Snap v1.4.0: ไฟไหม้ไพ่ (กระดาษไหม้จากขอบ + เปลวไฟจำลองแบบของไหล ไม่มีควัน)
// SnapBurn.start(ไพ่ [{ im, x, y, r }]) แล้วเรียก draw(ctx, dt) ทุกเฟรมจนคืน false
// ย่อขนาดตารางไฟเองถ้าเครื่องวาดไม่ทัน
// =====================================================================
(() => {
  const w = 190, h = 294, BW = 126, BH = 196, N = 48;
  const cl = (x) => Math.max(0, Math.min(1, x)), sm = (x) => (x = cl(x)) * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t;
  let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const mk = (W, H) => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const grid = (n) => { const g = Array.from({ length: (n + 2) * (n + 2) }, R); return (x, y) => { const X = x * n, Y = y * n, i = X | 0, j = Y | 0, u = sm(X - i), v = sm(Y - j), q = (a, b) => g[b * (n + 2) + a]; return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); }; };
  // ลำดับการไหม้ของกระดาษ 6 แบบ: ขอบและมุมหนึ่งก่อน
  const masks = Array.from({ length: 6 }, (_, v) => {
    const a = grid(4), b = grid(12), c = grid(36), m = new Float32Array(BW * BH), cx = v % 2 ? BW : 0, cy = v % 4 < 2 ? 0 : BH, k = w / BW;
    for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) m[j * BW + i] = 0.2 * Math.min(1, (Math.min(i, BW - i, j, BH - j) * k) / 95) + (0.34 * Math.hypot(i - cx, j - cy) * k) / 350 + 0.26 * a(i / BW, j / BH) + 0.13 * b(i / BW, j / BH) + 0.07 * c(i / BW, j / BH);
    return m;
  });
  const NZ = new Float32Array(65536);
  for (const [P, A] of [[8, 0.4], [19, 0.35], [43, 0.25]]) { const G = Array.from({ length: P * P }, R); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const X = (i / 256) * P, Y = (j / 256) * P, a = X | 0, b = Y | 0, u = sm(X - a), v = sm(Y - b), q = (x, y) => G[(y % P) * P + (x % P)]; NZ[j * 256 + i] += A * mix(mix(q(a, b), q(a + 1, b), u), mix(q(a, b + 1), q(a + 1, b + 1), u), v); } }
  const nz = (x, y) => NZ[((y & 255) << 8) | (x & 255)];
  const ramp = Array.from({ length: 256 }, (_, i) => { const k = sm((i / 255 - 0.05) / 0.95); return [255 * cl(k * 2.6), 255 * Math.pow(cl(k * 1.35), 1.7), 255 * Math.pow(cl(k * 1.12), 4.2)]; });
  const OX = 410, OY = 30, FW = 1100, FH = 900;
  let S = 5, GW, GH, M, F, em, ex, fc, fx, cards = [], sparks = [], t = 0, on = false, slow = 0, frames = 0, spent = 0;
  function size(s) { S = s; GW = Math.round(FW / S); GH = Math.round(FH / S); M = GW * GH; em = mk(GW, GH); ex = em.getContext("2d", { willReadFrequently: true }); fc = mk(GW, GH); fx = fc.getContext("2d"); clear(); }
  function clear() { F = {}; for (const k of "uvTpdabcw") F[k] = new Float32Array(M); }
  function adv(o, q, u, v, dt, k) { for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const p = j * GW + i; let X = i - u[p] * dt, Y = j - v[p] * dt; X = X < 0.5 ? 0.5 : X > GW - 1.5 ? GW - 1.5 : X; Y = Y < 0.5 ? 0.5 : Y > GH - 1.5 ? GH - 1.5 : Y; const a = X | 0, b = Y | 0, s = X - a, r = Y - b, z = b * GW + a; o[p] = ((1 - r) * ((1 - s) * q[z] + s * q[z + 1]) + r * ((1 - s) * q[z + GW] + s * q[z + GW + 1])) * k; } }
  function step(dt, E) {
    const { u, v, T, p, d, a, b, c, w: W } = F, q0 = 2.5 / S, nk = S / 1.25;
    for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const q = j * GW + i; W[q] = (v[q + 1] - v[q - 1] - u[q + GW] + u[q - GW]) * 0.5; }
    for (let j = 2; j < GH - 2; j++) for (let i = 2; i < GW - 2; i++) {
      const q = j * GW + i;
      if (E && E[q * 4 + 3] > 20) T[q] = Math.max(T[q], cl((nz(i * nk + t * 37, j * nk + t * 150) - 0.3) * 2.6));
      const gx = Math.abs(W[q + 1]) - Math.abs(W[q - 1]), gy = Math.abs(W[q + GW]) - Math.abs(W[q - GW]), l = Math.hypot(gx, gy) + 1e-4;
      u[q] += dt * 9 * (gy / l) * W[q] + dt * T[q] * 520 * q0 * (nz((i * S) / 2.5 + t * 23, (j * S) / 2.5 + t * 95) - 0.5); v[q] -= dt * 9 * (gx / l) * W[q] + dt * 250 * q0 * T[q];
    }
    for (let q = GW; q < M - GW; q++) d[q] = -0.5 * (u[q + 1] - u[q - 1] + v[q + GW] - v[q - GW]);
    p.fill(0);
    for (let k = 0; k < 10; k++) for (let j = 1; j < GH - 1; j++) for (let q = j * GW + 1, e = q + GW - 2; q < e; q++) p[q] = (d[q] + p[q - 1] + p[q + 1] + p[q - GW] + p[q + GW]) * 0.25;
    for (let j = 1; j < GH - 1; j++) for (let q = j * GW + 1, e = q + GW - 2; q < e; q++) { u[q] -= 0.5 * (p[q + 1] - p[q - 1]); v[q] -= 0.5 * (p[q + GW] - p[q - GW]); }
    adv(a, u, u, v, dt, 0.992); adv(b, v, u, v, dt, 0.992); adv(c, T, u, v, dt, 1);
    for (let q = 0; q < M; q++) { const z = c[q]; c[q] = Math.max(0, z - dt * (1.55 + 1.5 * z * z)); }
    Object.assign(F, { u: a, a: u, v: b, b: v, T: c, c: T });
  }
  function paint() {
    const o = new ImageData(GW, GH), d = o.data, T = F.T; let heat = 0;
    for (let q = 0; q < M; q++) { const z = Math.min(255, T[q] * 235) | 0; if (z < 8) continue; heat += T[q]; const c = ramp[z], A = Math.max(1, c[0]); d[q * 4] = 255; d[q * 4 + 1] = (c[1] / A) * 255; d[q * 4 + 2] = (c[2] / A) * 255; d[q * 4 + 3] = A; }
    fx.putImageData(o, 0, 0); return heat * S * S;
  }
  /** ไพ่หนึ่งใบไหม้ถึงขั้น k: กระดาษที่เหลือ + แนวขอบที่ติดไฟ */
  function char(c, k) {
    if (c.k === k) return; c.k = k;
    const th = 0.04 + (k / (N - 1)) * 0.92, m = masks[c.v], s = c.src.data, o = c.o.data, H = c.h.data;
    for (let p = 0, q = 0; p < m.length; p++, q += 4) {
      const z = m[p] - th; H[q + 3] = 0;
      if (z < 0 || !s[q + 3]) { o[q + 3] = 0; continue; }
      o[q + 3] = s[q + 3];
      if (z < 0.013) { o[q] = 255; o[q + 1] = 168; o[q + 2] = 74; } else if (z < 0.024) { o[q] = 196; o[q + 1] = 62; o[q + 2] = 14; }
      else if (z < 0.17) { const f = (z - 0.02) / 0.15, g = f * f * 0.9; o[q] = s[q] * (0.05 + 0.95 * g); o[q + 1] = s[q + 1] * (0.04 + 0.9 * g); o[q + 2] = s[q + 2] * (0.04 + 0.84 * g); }
      else { o[q] = s[q]; o[q + 1] = s[q + 1]; o[q + 2] = s[q + 2]; }
      if (z < 0.05) { H[q] = H[q + 1] = H[q + 2] = H[q + 3] = 255; }
    }
    c.cv.getContext("2d").putImageData(c.o, 0, 0); c.hc.getContext("2d").putImageData(c.h, 0, 0);
  }
  const put = (g, im, x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); };
  function start(list) {
    if (!em) size(S); else clear();
    t = 0; on = true; frames = spent = 0;
    cards = list.map((q, i) => {
      const cv = mk(BW, BH), x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(q.im, 0, 0, BW, BH);
      const src = x.getImageData(0, 0, BW, BH), a = i * 2.4 + 0.5, d = i < 3 ? 40 + i * 30 : 90 + Math.random() * 190;
      return { cv, hc: mk(BW, BH), src, o: new ImageData(BW, BH), h: new ImageData(BW, BH), v: i % masks.length, k: -1, x: q.x, y: q.y, r: q.r, bx: 960 + Math.cos(a) * d * 1.35, by: 525 + Math.sin(a) * d * 0.72, br: q.r + (Math.random() - 0.5) * 2.6, bd: Math.random() * 0.35, bs: 2.2 + Math.random() * 0.7 };
    });
    sparks = Array.from({ length: 70 }, () => ({ x: 960 + (Math.random() - 0.5) * 460, y: 520 + (Math.random() - 0.5) * 210, vx: (Math.random() - 0.5) * 70, vy: 60 + Math.random() * 110, l: 0.4 + Math.random() * 1.2, q: 0.15 + Math.random() * 2, z: 0.8 + Math.random() * 1.4, p: Math.random() * 9 }));
  }
  function draw(g, dt) {
    if (!on) return false;
    const t0 = performance.now(); dt = Math.min(0.05, dt); t += dt;
    ex.setTransform(1, 0, 0, 1, 0, 0); ex.clearRect(0, 0, GW, GH); ex.setTransform(1 / S, 0, 0, 1 / S, -OX / S, -OY / S);
    // แสงไฟบนโต๊ะตามความร้อนของเปลว
    const li = Math.min(0.5, (F.heat || 0) / 1e6 * 0.9);
    if (li > 0.004) { const q = g.createRadialGradient(960, 520, 30, 960, 520, 900); q.addColorStop(0, `rgba(255,146,58,${li})`); q.addColorStop(0.45, `rgba(205,84,24,${li * 0.35})`); q.addColorStop(1, "rgba(120,40,10,0)"); g.fillStyle = q; g.fillRect(0, 0, 1920, 1080); }
    let left = 0;
    for (const c of cards) {
      const f = 1 - Math.exp(-t * 7), k = Math.round(cl((t - c.bd * 0.6) / c.bs) * (N - 1)); if (k >= N - 1) continue; left++;
      char(c, k); const x = mix(c.x, c.bx, f), y = mix(c.y, c.by, f) - Math.sin(Math.min(1, t / 0.3) * Math.PI) * 26, r = mix(c.r, c.br, f);
      put(g, c.cv, x, y, r); put(ex, c.hc, x, y, r);
    }
    const E = left ? ex.getImageData(0, 0, GW, GH).data : null, n = dt > 0.024 ? 2 : 1;
    for (let i = 0; i < n; i++) step(dt / n, E);
    F.heat = paint();
    g.imageSmoothingQuality = "high"; g.drawImage(fc, OX, OY, GW * S, GH * S); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.25; g.drawImage(fc, OX - 8, OY - 10, GW * S + 16, GH * S + 14);
    g.lineCap = "round";
    for (const m of sparks) { const e = t - m.q; if (e < 0 || e > m.l) continue; const c = 1 - e / m.l, x = m.x + m.vx * e + Math.sin(e * 5 + m.p) * 10 * e, y = m.y - m.vy * e; g.globalAlpha = cl(c * 1.4) * (0.65 + 0.35 * Math.sin(t * 40 + m.p * 9)); g.strokeStyle = c > 0.7 ? "#ffe2a6" : c > 0.35 ? "#ff9b3a" : "#d9480f"; g.lineWidth = m.z; g.beginPath(); g.moveTo(x, y); g.lineTo(x - m.vx * 0.03, y + m.vy * 0.03); g.stroke(); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    // วาดไม่ทัน = ใช้ตารางหยาบขึ้นครั้งต่อไป
    const ms = performance.now() - t0; frames++; spent += ms; if (ms > 14) slow++;
    if (t > 3.6) { on = false; if (slow > frames * 0.4 && S < 9) size(S + 2); slow = 0; cards = []; }
    return on;
  }
  window.SnapBurn = { start, draw, stop() { on = false; cards = []; }, get on() { return on; }, get cost() { return frames ? spent / frames : 0; } };
})();
