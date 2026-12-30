// v3.10.0 ป้ายสถานะแบบถังหมักของเกม ("magic") ใช้กับต้นไม้และถังหมักปุ๋ย
// กำลังโต: ข้าวหลามตัดม่วง ขอบทอง · แถบชมพูไล่สีไหลขึ้นตามเวลา ผิวกระเพื่อมเหมือนน้ำ มีแสงวิ้งและประกาย
// พร้อมเก็บ: กรอบดำขอบทองจากรูปในเกม (img/magic-ready.png) · ไฟชมพูโปร่ง 3 ชั้นพลิ้วตามลม เศษไฟหลุดลอย แสงฟุ้งที่ขอบบน
(function () {
  const NS = "http://www.w3.org/2000/svg";
  let seq = 0;
  // ข้าวหลามตัดมุมมน (คำนวณไว้แล้ว): วงนอก / วงใน / แกนกลาง / ไว้ตัดรูป
  const OUT = "M-4.89,-76.99 Q0,-82.0 4.89,-76.99 L75.11,-5.01 Q80.0,0 75.17,5.07 L4.83,78.93 Q0,84.0 -4.83,78.93 L-75.17,5.07 Q-80.0,0 -75.11,-5.01 Z";
  const IN = "M-3.51,-57.44 Q0,-61.0 3.51,-57.44 L56.49,-3.56 Q60.0,0 56.52,3.59 L3.48,58.41 Q0,62.0 -3.48,58.41 L-56.52,3.59 Q-60.0,0 -56.49,-3.56 Z";
  const SHADOW = "M-4.89,-78.99 Q0,-84.0 4.89,-78.99 L77.11,-5.01 Q82.0,0 77.17,5.07 L4.83,80.93 Q0,86.0 -4.83,80.93 L-77.17,5.07 Q-82.0,0 -77.11,-5.01 Z";
  function growSvg(u) {
    return `<svg class="mgs" viewBox="-85 -88 170 176"><defs>
  <radialGradient id="${u}b" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#6a1a86"/><stop offset=".55" stop-color="#3a0649"/><stop offset="1" stop-color="#1c0024"/></radialGradient>
  <linearGradient id="${u}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
  <radialGradient id="${u}c" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#2d2d2d"/><stop offset="1" stop-color="#151515"/></radialGradient>
  <linearGradient id="${u}g" gradientUnits="userSpaceOnUse" x1="-90" y1="40" x2="90" y2="-40" spreadMethod="reflect"><stop offset="0" stop-color="#ff4fd8"/><stop offset=".25" stop-color="#c13cff"/><stop offset=".5" stop-color="#7a5cff"/><stop offset=".75" stop-color="#e04cff"/><stop offset="1" stop-color="#ff7ae6"/></linearGradient>
  <linearGradient id="${u}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".08" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff"/></linearGradient>
  <mask id="${u}m"><path class="mwm" fill="url(#${u}f)"/></mask>
  <linearGradient id="${u}s" gradientUnits="userSpaceOnUse" x1="-30" y1="0" x2="30" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="${u}r"><path clip-rule="evenodd" d="${OUT} ${IN}"/></clipPath>
  <filter id="${u}k" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .75  0 0 0 0 .35  0 0 0 0 .9  0 0 0 .55 -.18"/></filter>
  <filter id="${u}w"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
 <path d="${SHADOW}" fill="#1a0a05" opacity=".5"/>
 <path fill-rule="evenodd" d="${OUT} ${IN}" fill="url(#${u}b)"/>
 <g clip-path="url(#${u}r)"><rect x="-90" y="-90" width="180" height="180" fill="url(#${u}v)"/><rect class="msm" x="-120" y="-120" width="240" height="240" filter="url(#${u}k)" opacity=".5"/></g>
 <g clip-path="url(#${u}r)"><path class="mwg" fill="#ff8cff" opacity=".6" filter="url(#${u}w)"/>
  <g mask="url(#${u}m)"><rect x="-100" y="-100" width="200" height="200" fill="url(#${u}g)"/><rect class="msh" x="-30" y="-100" width="60" height="200" fill="url(#${u}s)"/><g class="msp" filter="url(#${u}w)"></g></g>
  <path class="mwe" fill="none" stroke="#ffd2ff" stroke-width="1.3" opacity=".9" filter="url(#${u}w)"/></g>
 <path d="${OUT}" fill="none" stroke="#e3b25e" stroke-width="3.2"/>
 <path d="${IN}" fill="url(#${u}c)" stroke="#e3b25e" stroke-width="2.6"/>
 <path d="M-15,48 v4 M15,48 v4" stroke="#d9a650" stroke-width="1.2"/>
 <g fill="none" stroke="#e0a94c" stroke-width="1.6" stroke-linecap="round"><path d="M-10,74 q5,-5 9,0 q2,4 -2,5 q-3,0 -3,-3"/><path d="M10,74 q-5,-5 -9,0 q-2,4 2,5 q3,0 3,-3"/><circle cx="0" cy="80" r="2.2"/></g></svg>`;
  }
  function fireSvg(u) {
    return `<svg class="mgf" viewBox="-92.5 -92.5 185 185"><defs>
  <filter id="${u}d" x="-100%" y="-100%" width="300%" height="300%"><feTurbulence type="fractalNoise" baseFrequency="0.045 0.03" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="20" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="1.1"/></filter>
  <linearGradient id="${u}k" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c65ac8" stop-opacity=".8"/><stop offset="1" stop-color="#8a2f90" stop-opacity="0"/></linearGradient>
  <linearGradient id="${u}c" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#ffe4ff" stop-opacity=".8"/><stop offset="1" stop-color="#ffc8ff" stop-opacity="0"/></linearGradient>
  <filter id="${u}s" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <linearGradient id="${u}t" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd6ff" stop-opacity=".5"/><stop offset=".15" stop-color="#ffd6ff" stop-opacity=".95"/><stop offset=".45" stop-color="#e79af2" stop-opacity=".7"/><stop offset="1" stop-color="#b56ccc" stop-opacity="0"/></linearGradient>
  <filter id="${u}e" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="3.5"/></filter></defs>
 <path class="meg" d="M-58,-24 L0,-82 L58,-24" fill="none" stroke="#f5a8ff" stroke-width="7" stroke-linejoin="round" filter="url(#${u}e)" opacity=".75"/>
 <g class="mbk" filter="url(#${u}d)" opacity=".6"></g><g class="mtg" filter="url(#${u}d)" opacity=".75"></g><g class="mco" filter="url(#${u}d)" opacity=".7"></g><g class="msk" filter="url(#${u}s)"></g></svg>`;
  }
  // html ของป้าย · pic = <img>/<b> รูปผลผลิต · lines = บรรทัดข้อความใต้ป้าย (บรรทัดแรกที่เป็นเวลาจะอัปเดตเองทุกเฟรม)
  function html(ripe, pic) {
    const u = `pkm${++seq}_`;
    return ripe
      ? `<div class="mg ripe">${fireSvg(u)}<img class="mgr" src="img/magic-ready.png" alt=""><div class="mgp">${pic}</div></div>`
      : `<div class="mg">${growSvg(u)}<div class="mgp">${pic}</div></div>`;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function el(g, tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); g.appendChild(e); return e; }
  // เตรียมชิ้นส่วนที่ขยับ หลังใส่ html ลงในป้าย
  function init(node) {
    const q = (c) => node.querySelector(c);
    const m = { ripe: !!q(".mg.ripe"), pct: 0, t0: performance.now() / 1000 - Math.random() * 10 };
    if (!m.ripe) {
      const u = (q(".mgs defs linearGradient[id$='g']") || {}).id;
      m.wm = q(".mwm"); m.wg = q(".mwg"); m.we = q(".mwe"); m.sh = q(".msh"); m.g = u ? node.querySelector(`#${u}`) : null;
      const sp = q(".msp"); m.sp = [];
      for (let i = 0; i < 16; i++) m.sp.push({ e: el(sp, "circle", { r: rnd(0.6, 1.7).toFixed(2), fill: "#fff" }), x: rnd(-80, 80), o: rnd(0, 5), T: rnd(2.5, 5), dy: rnd(0, 10) });
    } else {
      const fid = (q(".mgf defs linearGradient[id$='t']") || {}).id || "", base = fid.slice(0, -1);
      m.eg = q(".meg"); m.T = []; m.S = []; m.B = [];
      const tg = q(".mtg"), bk = q(".mbk"), co = q(".mco"), sk = q(".msk");
      [-22, -4, 14, 30].forEach((x, i) => {
        const e = el(tg, "path", { fill: `url(#${base}t)`, "fill-opacity": ".55" }), rim = el(tg, "path", { fill: "none", stroke: "#ffe0ff", "stroke-width": "1.6", "stroke-opacity": ".85" });
        m.T.push({ e, rim, bk: el(bk, "path", { fill: `url(#${base}k)` }), co: el(co, "path", { fill: `url(#${base}c)` }), x, h: i > 2 ? 30 : rnd(58, 82), w: i > 2 ? 5 : rnd(6.5, 9.5), p: rnd(0, 10), f: rnd(0.8, 1.7) });
      });
      for (let i = 0; i < 3; i++) m.B.push({ e: el(tg, "path", { fill: `url(#${base}t)` }), t0: -rnd(0, 2), T: rnd(1.2, 2), x: 0, s: 8 });
      for (let i = 0; i < 26; i++) m.S.push({ e: el(sk, "rect", { fill: i % 3 ? "#ffd6ff" : "#ffffff" }), t0: -rnd(0, 2), T: rnd(0.6, 1.5) });
      m.rf = q(".mgr");
    }
    node._mg = m;
    return m;
  }
  function shape(x, y, h, w, lean, curl) {
    const tx = x + lean, ty = y - h, f = (n) => n.toFixed(1);
    return `M${f(x - w)},${f(y)} C${f(x - w * 0.9)},${f(y - h * 0.4)} ${f(tx - w * 0.5 - curl)},${f(ty + h * 0.35)} ${f(tx)},${f(ty)} C${f(tx + w * 0.35 - curl)},${f(ty + h * 0.45)} ${f(x + w * 0.8)},${f(y - h * 0.35)} ${f(x + w)},${f(y)} Z`;
  }
  function tickGrow(m, ph) {
    const y = 84 - Math.max(0, Math.min(1, m.pct)) * 166;
    let d = `M-90,${y.toFixed(1)}`;
    for (let x = -90; x <= 90; x += 6) d += ` L${x},${(y + Math.sin(x / 11 + ph * 2.6) * 1.8 + Math.sin(x / 5.5 - ph * 4.1) * 0.9).toFixed(1)}`;
    const top = d; d += " L90,120 L-90,120 Z";
    if (m.wm) m.wm.setAttribute("d", d);
    if (m.wg) m.wg.setAttribute("d", d);
    if (m.we) m.we.setAttribute("d", top);
    if (m.g) m.g.setAttribute("gradientTransform", `translate(${((ph * 22) % 360).toFixed(1)},0)`);
    if (m.sh) m.sh.setAttribute("transform", `rotate(25) translate(${(((ph * 45) % 260) - 130).toFixed(1)},0)`);
    for (const k of m.sp) { const a = ((ph + k.o) % k.T) / k.T; k.e.setAttribute("cx", k.x.toFixed(1)); k.e.setAttribute("cy", (84 - a * 120 + k.dy).toFixed(1)); k.e.setAttribute("opacity", (Math.sin(a * Math.PI) * (0.5 + 0.5 * Math.sin(ph * 9 + k.o * 7))).toFixed(2)); }
  }
  function tickFire(m, ph) {
    const wind = Math.sin(ph * 1.2) * 5 + Math.sin(ph * 2.9 + 1) * 3;
    if (m.eg) m.eg.setAttribute("opacity", (0.6 + Math.sin(ph * 3.3) * 0.15).toFixed(2));
    if (m.rf) m.rf.style.filter = `drop-shadow(0 0 ${(2 + Math.sin(ph * 3) * 0.8).toFixed(1)}px #ffc6ff) drop-shadow(0 0 4px rgba(230,110,255,.45))`;
    for (const t of m.T) {
      const y = -80 + Math.abs(t.x) * 0.97 + 11;
      const k = 0.75 + 0.25 * Math.sin(ph * 3.1 * t.f + t.p) + 0.12 * Math.sin(ph * 7.3 * t.f + t.p * 2);
      const lean = wind * (0.6 + k * 0.5) + Math.sin(ph * 2.2 * t.f + t.p) * 6 + t.x * 0.15, cu = Math.sin(ph * 4 * t.f + t.p) * 4;
      const dd = shape(t.x, y, t.h * k, t.w, lean, cu); t.e.setAttribute("d", dd); t.rim.setAttribute("d", dd);
      t.bk.setAttribute("d", shape(t.x - 3, y + 2, t.h * k * 1.15, t.w * 1.6, lean * 1.15 - 4, cu * 1.3));
      t.co.setAttribute("d", shape(t.x + lean * 0.05, y - 1, t.h * k * 0.5, t.w * 0.45, lean * 0.45, cu * 0.5));
      t.tip = [t.x + lean, y - t.h * k]; t.y = y;
    }
    for (const p of m.S) {   // เศษไฟหลุดจากข้างเปลว ลอยขึ้น หมุน แล้วจาง
      let a = (ph - p.t0) / p.T;
      if (a >= 1 || a < 0) {
        p.t0 = ph; a = 0; const t = m.T[Math.floor(Math.random() * m.T.length)], q = Math.random();
        p.x = t.x + (t.tip ? (t.tip[0] - t.x) * q : 0) + (Math.random() < 0.5 ? -1 : 1) * t.w * (1 - q) * 0.9;
        p.y = (t.y || -70) - 5 - (t.tip ? ((t.y || -70) - 5 - t.tip[1]) * q : 30); p.rot = rnd(0, 90); p.vx = rnd(-8, 8); p.r = rnd(0.8, 2.2);
      }
      const cx = p.x + p.vx * a + wind * a, cy = p.y - a * 30, z = p.r * (1 - a * 0.5) * 1.4;
      p.e.setAttribute("x", (cx - z / 2).toFixed(1)); p.e.setAttribute("y", (cy - z / 2).toFixed(1)); p.e.setAttribute("width", z.toFixed(2)); p.e.setAttribute("height", (z * (1.3 + (p.rot % 1))).toFixed(2));
      p.e.setAttribute("transform", `rotate(${(p.rot + a * 120).toFixed(0)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
      p.e.setAttribute("opacity", (Math.sin(Math.PI * a) * (0.6 + 0.4 * Math.sin(ph * 23 + p.t0 * 9))).toFixed(2));
    }
    for (const b of m.B) {   // เปลวเล็กที่หลุดลอยขึ้นไปแล้วจางหาย
      let a = (ph - b.t0) / b.T; if (a >= 1 || a < 0) { b.t0 = ph; a = 0; b.x = rnd(-26, 26); b.s = rnd(6, 11); }
      const y = -60 - a * 45 + Math.abs(b.x) * 0.5, x = b.x + wind * a * 1.5 + Math.sin(a * 6 + b.t0) * 4;
      b.e.setAttribute("d", shape(x, y, b.s * 2.2 * (1 - a * 0.5), b.s * 0.6 * (1 - a * 0.4), wind * 0.4, 2));
      b.e.setAttribute("opacity", (Math.sin(Math.PI * a) * 0.8).toFixed(2));
    }
  }
  // ขยับทุกป้ายที่แสดงอยู่ (เรียกทุกเฟรมของเบราว์เซอร์)
  function tick(nodes) {
    const now = performance.now() / 1000;
    for (const n of nodes) { const m = n._mg; if (!m || n.style.display === "none") continue; const ph = now - m.t0; if (m.ripe) tickFire(m, ph); else tickGrow(m, ph); }
  }
  window.PKMagic = { html, init, tick };
})();
