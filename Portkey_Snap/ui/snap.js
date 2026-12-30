// =====================================================================
// Portkey_Snap v1.3.0: หน้าต่างไพ่ไฟตำนาน (ตั้งวง ร่วมวง รอเพื่อน เล่น อันดับ วิธีเล่น)
// แสดงผลและส่งปุ่มอย่างเดียว · เวลาตบนับจากตอนที่ไพ่หงายบนจอเครื่องนี้
// =====================================================================
(() => {
  const $ = (id) => document.getElementById(id), send = (n, d) => { if (typeof callEvent === "function") callEvent(`s:${n}`, d === undefined ? null : JSON.stringify(d)); };
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const int = (v) => Math.max(0, Math.floor(Number(v) || 0)), num = (v) => int(v).toLocaleString("en-US"), sec = (ms) => (int(ms) / 1000).toFixed(2);
  const now = () => performance.now();
  let setup = null, join = null, G = null, top = null, help = false, ask = false, pick = { mode: "free", n: 50, lv: "easy", count: 2 }, sent = 0;
  let mute = false; try { mute = localStorage.getItem("snapMute") === "1"; } catch { /* จำไม่ได้ก็ไม่เป็นไร */ }
  const head = (t, x, chip) => `<header><h1>${t}</h1>${chip ? `<span class="chip gold">${chip}</span>` : ""}${x ? `<button class="x" data-a="${x}">✕</button>` : ""}</header>`;
  const btn = (a, l, cls = "", more = "") => `<button class="btn ${cls}" data-a="${a}" ${more}>${l}</button>`;
  const back = (d) => `<img class="back" src="img/back-${d === "w" ? "w" : "b"}.webp" alt="">`;

  // ---------------- หน้าต่าง ----------------
  const helpBox = () => `<div class="panel mid" style="width:600px">${head("วิธีเล่น", "nohelp")}<div class="body help">
    <div><b>1. เปิดไพ่</b><br>ถึงตาคุณ กด <span class="key">F</span>เปิดไพ่ลงกองกลาง กดล่วงหน้าได้ ไม่กดใน 4 วินาทีไพ่เปิดเอง</div>
    <div><b>2. รูปซ้ำ ตบเลย</b><br>รูปเหมือนใบก่อนหน้า กด <span class="key">Space</span>ใครเร็วสุดได้ทั้งกอง ใช้เมาส์คลิกปุ่มบนจอก็ได้</div>
    <div><b>3. ตบผิดโดนปรับ</b><br>รูปไม่ซ้ำแต่กดไป เสียไพ่ 2 ใบลงกอง</div>
    <div><b>4. ระวังกองไหม้</b><br>กองครบ 15 ใบแล้วไม่มีใครได้ ไพ่ทั้งกองไหม้หายไป</div>
    <div><b>5. ใครชนะ</b><br>ไพ่หมดมือตกรอบ เหลือคนสุดท้ายชนะ ครบ 6 นาทีคนไพ่เยอะสุดชนะ</div></div></div>`;
  function topBox() {
    const row = (r) => `<tr class="${r.me ? "me" : ""}"><td>${int(r.n)}<td>${esc(r.name)}${r.me ? " (คุณ)" : ""}<td>${num(r.w)}<td>${num(r.l)}<td>${r.fast ? `${sec(r.fast)} วิ` : "-"}</tr>`;
    return `<div class="panel mid" style="width:640px">${head("อันดับไพ่ไฟตำนาน", "notop")}<div class="body">${top.list.length ? `<table><tr><th>อันดับ<th>ชื่อ<th>ชนะ<th>แพ้<th>ตบเร็วสุด</tr>${top.list.map(row).join("")}${top.me ? `<tr><td colspan="5">...</td></tr>${row(top.me)}` : ""}</table>` : `<div class="card" style="text-align:center">ยังไม่มีใครเล่นจบเกม</div>`}<div class="mu" style="margin-top:10px">ไม่นับตาที่เล่นกับบอท</div></div></div>`;
  }
  const betBad = () => { const s = setup; return pick.mode !== "bet" ? "" : pick.n < 1 || pick.n > s.betMax ? `วางได้ 1 ถึง ${num(s.betMax)}` : pick.n > s.money ? `${esc(s.coin)}ไม่พอ` : ""; };
  function setupBox() {
    const s = setup, quick = [...new Set([50, 100, 500].filter((n) => n < s.betMax).concat(s.betMax))].slice(0, 4), max = Math.min(3, s.seats - 1);
    if (pick.mode === "bet" && !s.betOn) pick.mode = "free"; if (pick.mode === "bot" && !s.bots.length) pick.mode = "free"; pick.count = Math.min(pick.count, max); const bad = betBad();
    const opt = (k, t, x, off) => btn("mode", `<b>${t}</b><span>${x}</span>`, `opt ${pick.mode === k ? "gold" : ""}`, `data-v="${k}" ${off ? "disabled" : ""}`);
    return `<div class="panel mid" style="width:600px">${back(s.deck)}${head("ไพ่ไฟตำนาน", "close", `มี ${num(s.money)} ${esc(s.coin)}`)}<div class="body">
      <div class="mu">${esc(s.name)} · นั่งลงตรงนี้เลย ล้อมวงได้ ${int(s.seats)} คน</div>
      <div class="lb">เล่นแบบไหน</div><div class="row" style="align-items:stretch">${opt("free", "เล่นเฉยๆ", "เล่นสนุก ไม่มีเงิน")}${opt("bet", "เดิมพัน", s.betOn ? "ผู้ชนะได้เงินทั้งกอง" : "ตอนนี้ปิดอยู่", !s.betOn)}${s.bots.length ? opt("bot", "เล่นกับบอท", "เริ่มได้เลย ไม่มีเงิน ไม่นับอันดับ") : ""}</div>
      ${pick.mode === "bot" ? `<div class="lb">ระดับบอท</div><div class="row">${s.bots.map(([k, n]) => btn("lv", esc(n), k === pick.lv ? "gold" : "", `data-v="${esc(k)}"`)).join("")}</div><div class="lb">จำนวนบอท</div><div class="row">${Array.from({ length: max }, (_, i) => btn("count", `${i + 1} ตัว`, i + 1 === pick.count ? "gold" : "", `data-v="${i + 1}"`)).join("")}</div>` : ""}
      ${pick.mode === "bet" ? `<div class="lb">วางเงินคนละ (สูงสุด ${num(s.betMax)} ${esc(s.coin)})</div><div class="row">${btn("add", "−10", "fix", `data-v="-10"`)}<input id="n" inputmode="numeric" maxlength="9" value="${pick.n}">${btn("add", "+10", "fix", `data-v="10"`)}${quick.map((n) => btn("bet", num(n), "", `data-v="${n}"`)).join("")}</div>` : ""}
      <div class="mu bad-t" id="bad" style="min-height:20px;margin-top:8px">${bad}</div>
      <div class="row" style="margin-top:6px">${btn("top", "อันดับ", "fix")}${btn("help", "วิธีเล่น", "fix")}${btn("open", pick.mode === "bot" ? "กางไพ่ เล่นกับบอท" : "กางไพ่ รอเพื่อน", "gold", `id="go" ${bad ? "disabled" : ""}`)}</div></div></div>`;
  }
  function joinBox() {
    const j = join, c = esc(j.coin);
    return `<div class="panel mid" style="width:540px">${back(j.deck)}${head(`วงของ ${esc(j.host)}`, "close", `มี ${num(j.money)} ${c}`)}<div class="body">
      <div class="lb">คนในวง ${j.names.length} จาก ${int(j.seats)} ที่</div><div class="seats">${j.names.map((n) => `<div class="card">${esc(n)}</div>`).join("")}</div>
      <div class="card" style="margin-top:12px;line-height:1.7">${j.bet ? `วางเงินคนละ <span class="g">${num(j.bet)} ${c}</span> ผู้ชนะได้ทั้งกอง<br><span class="mu">ออกหรือหลุดกลางเกม เงินอยู่ในกองต่อ</span>` : "เล่นเฉยๆ ไม่มีเงิน"}</div>
      <div class="mu bad-t" style="min-height:20px;margin-top:6px">${esc(j.no)}</div>
      <div class="row" style="margin-top:4px">${btn("help", "วิธีเล่น", "fix")}${btn("accept", j.bet ? `ร่วมวง วาง ${num(j.bet)} ${c}` : "ร่วมวง", "gold", j.no ? "disabled" : "")}</div></div></div>`;
  }
  const WHY = { last: "เหลือคนสุดท้าย", time: "ครบเวลา ไพ่เยอะสุด", left: "คนอื่นออกหมด" };
  function lobbyBox() {
    const s = G, r = s.result, ready = s.list.length > 1 && s.list.every((x) => x.sit), empty = Math.max(0, s.seats - s.list.length);
    const res = r ? `<div class="card res"><b class="${r.you === "win" ? "g" : ""}">${r.you === "win" ? "คุณชนะ" : `${r.names.map(esc).join(" และ ")} ชนะ`}</b><br><span class="mu">${WHY[r.why] || ""}${r.fast ? ` · ตบเร็วสุด ${esc(r.fast.name)} ${sec(r.fast.ms)} วิ` : ""}</span>${r.pot ? `<br>${r.names.length > 1 ? "แบ่งกอง" : "ได้"} <span class="g">${num(r.pot)} ${esc(s.coin)}</span>` : ""}</div>` : "";
    return `<div class="panel mid" style="width:580px">${back(s.deck)}${head(r ? "จบเกม" : "ไพ่ไฟตำนาน", "", s.bet ? `คนละ ${num(s.bet)} ${esc(s.coin)}` : s.bot ? "เล่นกับบอท" : "เล่นเฉยๆ")}<div class="body">${res}
      <div class="lb">คนในวง ${s.list.length} จาก ${int(s.seats)} ที่</div><div class="seats">${s.list.map((x) => `<div class="card ${x.me ? "me" : ""}">${esc(x.name)}${x.me ? " (คุณ)" : ""}${x.sit ? "" : ` <span class="mu">กำลังมา</span>`}</div>`).join("")}${s.bot ? "" : Array.from({ length: empty }, () => `<div class="card mu">ว่าง</div>`).join("")}</div>
      <div class="mu" style="margin:10px 0 4px;min-height:20px">${s.host ? (ready ? "พร้อมแล้ว กดเริ่มได้เลย" : s.list.length > 1 ? "รอให้ทุกคนนั่งก่อน" : "คนอื่นกด Alt ที่กองไพ่เพื่อร่วมวง ครบ 2 คนเริ่มได้") : `รอ ${esc(s.hostName)} กดเริ่ม`}</div>
      <div class="row">${btn("leave", s.host ? "เก็บไพ่" : "ลุก", "fix bad")}${btn("top", "อันดับ", "fix")}${btn("help", "วิธีเล่น", "fix")}${btn("pose", "เปลี่ยนท่า", "fix")}${s.host ? btn("start", r ? `เล่นอีกตา ${s.list.length} คน` : `เริ่มเกม ${s.list.length} คน`, "gold", ready ? "" : "disabled") : ""}</div></div></div>`;
  }
  function render() {
    const play = G && G.phase === "play";
    $("play").className = play ? (ask ? "on hide" : "on") : "";
    const f = document.activeElement && document.activeElement.id === "n";
    $("win").innerHTML = help ? helpBox() : top ? topBox() : play ? "" : G ? lobbyBox() : join ? joinBox() : setup ? setupBox() : "";
    if (f && $("n")) { const n = $("n"); n.focus(); n.setSelectionRange(9, 9); }
  }

  // ---------------- เสียง (สร้างในเครื่อง ไม่ใช้ไฟล์) ----------------
  let ac = null, noise = null;
  function sound(kind) {
    if (mute) return;
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ac.state === "suspended") ac.resume();
      const t = ac.currentTime, puff = (at, len, freq, vol, q = 0.8, type = "bandpass") => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0005, at + len); s.connect(f).connect(g).connect(ac.destination); s.start(at, Math.random()); s.stop(at + len); };
      if (kind === "flip") puff(t, 0.09, 2600, 0.16);
      else if (kind === "slap") { puff(t, 0.12, 420, 0.5, 0.7); puff(t, 0.05, 2200, 0.15); }
      else if (kind === "wrong") puff(t, 0.25, 180, 0.4, 1, "lowpass");
      else if (kind === "burn") { puff(t, 1.9, 300, 0.22, 0.5, "lowpass"); for (let i = 0; i < 46; i++) puff(t + Math.pow(Math.random(), 1.4) * 2.8, 0.02 + Math.random() * 0.03, 1200 + Math.random() * 3200, 0.05 + Math.random() * 0.1, 2); }
    } catch { ac = null; }
  }

  // ---------------- ไพ่ ----------------
  const w = 190, h = 294, K = 1.5, faces = new Map(), backs = {};
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const box = (x, X, Y, W, H, r) => { x.beginPath(); x.roundRect(X, Y, W, H, r); };
  function blank(deck) {
    const c = document.createElement("canvas"); c.width = w * K; c.height = h * K; const x = c.getContext("2d"), dark = deck === "b"; x.scale(K, K);
    box(x, 0, 0, w, h, 12); x.clip(); const g = x.createLinearGradient(0, 0, w, h);
    for (const [p, v] of dark ? [[0, "#1d1914"], [0.55, "#120f0c"], [1, "#1a1611"]] : [[0, "#f3ead2"], [0.55, "#e2d5b4"], [1, "#efe5ca"]]) g.addColorStop(p, v);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = dark ? "rgba(169,152,110,.28)" : "rgba(138,106,48,.42)"; x.lineWidth = 1.6; x.lineCap = "round";
    const p = new Path2D("M5 20c18-22 44-8 34 10s-26 4-18-6M90 60c-22-14-40 8-24 20s22-8 12-12M10 118c10-26 40-22 38-4s-22 14-18 2M60 8c14-4 26 10 14 18M4 74c14 2 18 16 6 22M70 128c-4-16 14-24 22-12");
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { x.save(); x.translate(i * 95, j * 133); x.stroke(p); x.restore(); }
    x.strokeStyle = dark ? "#4a4130" : "#d8c48f"; x.lineWidth = 3; box(x, 1, 1, w - 2, h - 2, 11); x.stroke();
    return [c, x, dark];
  }
  const fit = (x, t, size, weight, max) => { do { x.font = `${weight} ${size}px Pridi, "Leelawadee UI", "Noto Serif Thai", serif`; size -= 0.5; } while (x.measureText(t).width > max && size > 9); };
  function drawFace(deck, d, im) {
    const [c, x, dark] = blank(deck);
    if (im) x.drawImage(im, 13, 13, 164, 240);
    for (const [o, v, l] of dark ? [[0.5, "#cdb88c", 1.5], [2.2, "#15120f", 1.8], [3.6, "#7d6b4a", 1]] : [[0.5, "#c9ab62", 1.5], [2.2, "#fffdf6", 1.8], [3.6, "#dccb9d", 1]]) { x.strokeStyle = v; x.lineWidth = l; box(x, 13 - o, 13 - o, 164 + o * 2, 240 + o * 2, 3); x.stroke(); }
    x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = dark ? "#e8d9b5" : "#4a3c22";
    if (d.from) { fit(x, d.name, 16.5, 500, 164); x.fillText(d.name, w / 2, 273); x.fillStyle = "#7a6538"; fit(x, d.from, 11, 400, 164); x.fillText(d.from, w / 2, 286); } else { fit(x, d.name, 19, 500, 164); x.fillText(d.name, w / 2, 280); }
    return c;
  }
  async function art(deck, cards) {
    if (!backs[deck]) { const [c, x] = blank(deck); backs[deck] = c; load(`img/back-${deck}.webp`).then((im) => { if (im) x.drawImage(im, 0, 0, w, h); }); }
    try { await Promise.race([document.fonts.load('500 19px Pridi', "กขค"), new Promise((r) => setTimeout(r, 800))]); } catch { /* ใช้ฟอนต์ของเครื่อง */ }
    await Promise.all(cards.map(async (d) => { if (!faces.has(d.img)) { faces.set(d.img, drawFace(deck, d, null)); const im = await load(`img/${d.img}.webp`); faces.set(d.img, drawFace(deck, d, im)); } }));
  }

  // ---------------- ตอนเล่น ----------------
  const g = $("cv").getContext("2d"), sm = (x) => (x = Math.max(0, Math.min(1, x))) * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t;
  let P = null;        // { gid, cards (บนโต๊ะ), spot, canAt, shown: Map เลขใบ -> เวลาที่หงาย, seq, slapped }
  const FLIP = 300, SHOW = 150;
  /** ที่ของแต่ละคนบนจอ: เราอยู่ล่าง คนอื่นเรียงตามเข็มนาฬิกา */
  function spots(n, me) {
    const L = { 1: [[960, 62]], 2: [[330, 300], [1590, 300]], 3: [[280, 380], [960, 62], [1640, 380]], 4: [[280, 520], [560, 130], [1360, 130], [1640, 520]], 5: [[280, 540], [430, 190], [960, 62], [1490, 190], [1640, 540]] }[n - 1] || [], out = [];
    for (let i = 0; i < n; i++) { const k = (i - me + n) % n; out.push(k === 0 ? { x: 960, y: 1012, dx: 960, dy: 872, k: 0.6, r: 0 } : { x: L[k - 1][0], y: L[k - 1][1], dx: L[k - 1][0], dy: L[k - 1][1] + 112, k: 0.42, r: ((k * 5) % 9 - 4) / 40 }); }
    return out;
  }
  const me = () => G.me, alive = () => me() >= 0 && !G.ps[me()].out;
  function hudBuild() {
    $("hud").innerHTML = G.ps.map((p, i) => `<div class="panel hs pl" id="p${i}" style="left:${P.spot[i].x}px;top:${P.spot[i].y}px"><b>${i === me() ? "คุณ" : esc(p.name)}</b><span class="n"></span><i class="tm"></i></div>`).join("")
      + `<div class="panel hs" id="info" style="left:1335px;top:520px">ในกอง <b id="cnt">0</b> / ${int(G.cap)}</div>${G.pot ? `<div class="panel hs" style="left:1335px;top:580px">กองกลาง <b class="g">${num(G.pot)} ${esc(G.coin)}</b></div>` : ""}
      <div class="panel hs" id="say" style="left:960px;top:300px"></div>
      <div class="panel hs" id="keys" style="left:1335px;top:1012px"><span class="kb" data-k="F"><span class="key" id="kF">F</span><span id="tF">เปิดไพ่</span></span><span class="kb" data-k="Space"><span class="key" id="kS">Space</span>ตบ</span></div>
      <div class="panel hs" style="left:610px;top:1012px"><b id="time" style="font-variant-numeric:tabular-nums"></b>${btn("mute", mute ? "เปิดเสียง" : "ปิดเสียง", "", `id="mute"`)}${btn("pose", "เปลี่ยนท่า")}${btn("ask", "ออก", "bad")}</div>`;
    hud();
  }
  /** หน้า Esc: ซ่อนจอเล่นทั้งหมด เกมยังเดินต่อ */
  function askBox() { const a = $("askbox"); $("play").classList.toggle("hide", ask); if (P && ask) P.want = false; if (a) a.innerHTML = ask ? `<div class="panel ask" style="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%)"><b>ออกจากเกมจริงไหม</b><br><span class="mu">นับว่าแพ้${G.pot ? " และไม่ได้เงินคืน" : ""}<br>เกมยังเดินอยู่ ถ้าถึงตาคุณ ไพ่จะเปิดเองเมื่อหมดเวลา</span><div class="row" style="margin-top:12px">${btn("noask", "เล่นต่อ")}${btn("leave", "ออก", "bad")}</div></div>` : ""; }
  function hud() {
    if (!P || !$("p0")) return;
    G.ps.forEach((p, i) => { const el = $(`p${i}`); el.querySelector(".n").textContent = p.out ? "ตกรอบ" : `${p.n} ใบ`; el.classList.toggle("turn", !p.out && G.turn === i); el.classList.toggle("out", !!p.out); });
    $("cnt").textContent = G.pile; $("cnt").classList.toggle("hot", G.pile >= G.cap - 3);
    $("kS").classList.toggle("dim", !alive());
  }
  let sayT = 0;
  const say = (html, ms = 1700, y = 300) => { const s = $("say"); if (!s) return; s.innerHTML = html; s.style.top = `${y}px`; s.classList.add("on"); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove("on"), ms); };
  const nm = (i) => (i === me() ? "คุณ" : esc(G.ps[i] ? G.ps[i].name : ""));
  const setHands = (d) => { if (Array.isArray(d.hands)) d.hands.forEach((n, i) => { if (G.ps[i]) G.ps[i].n = n; }); if (d.turn !== undefined) G.turn = d.turn; if (d.canIn !== undefined) P.canAt = now() + d.canIn; };
  function begin() {
    P = { gid: G.gid, cards: [], spot: spots(G.ps.length, Math.max(0, me())), canAt: now() + G.canIn, shown: new Map(), seq: G.seq, slapped: -1, want: false, sentAt: 0, hit: null, endAt: now() + G.left, z: 0 };
    ask = false; askBox(); help = false; top = null; window.SnapBurn.stop(); art(G.deck, G.cards);
    for (let i = 0; i < Math.min(G.pile, 4) && G.top >= 0; i++) add(G.top, -1, -9999);
    hudBuild(); if (G.seq === 0) say("เริ่มเกม", 1500);
    if (!raf) { lastT = now(); raf = requestAnimationFrame(frame); }
  }
  function add(k, p, t0) { const c = { k, p, t0, x: 960 + (Math.random() - 0.5) * 64, y: 520 + (Math.random() - 0.5) * 40, r: (Math.random() - 0.5) * 0.42, z: P.z++ }; P.cards.push(c); return c; }
  const put = (im, x, y, r, sx, sy, sh) => { if (!im) return; g.save(); g.translate(x, y); g.rotate(r); g.scale(sx, sy); if (sh) { g.shadowColor = "#000b"; g.shadowBlur = 14; g.shadowOffsetY = 7; } g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); };
  const face = (k) => faces.get((G.cards[k] || {}).img) || backs[G.deck];
  let raf = 0, lastT = 0, burned = 0, bFrames = 0;
  function frame() {
    raf = 0; if (!P || !G || G.phase !== "play") return;
    const t = now(), dt = (t - lastT) / 1000; lastT = t;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, 1920, 1080);
    G.ps.forEach((p, i) => { const q = P.spot[i], n = p.out ? 0 : Math.min(4, Math.ceil(p.n / 4)); for (let k = 0; k < n; k++) put(backs[G.deck], q.dx - k * 2, q.dy - k * 2.4, q.r, q.k, q.k, k === 0); });
    P.cards = P.cards.filter((c) => !(c.t1 && t > c.t1 + 450));
    const rest = P.cards.filter((c) => t - c.t0 >= FLIP && !c.t1), deep = rest.length - 6;     // ใบล่างๆ โดนบังหมด ไม่ต้องวาด
    for (const c of P.cards) {
      if (!c.t1 && rest.indexOf(c) >= 0 && rest.indexOf(c) < deep) continue;
      const f = sm((t - c.t0) / FLIP), q = P.spot[c.p] || { dx: c.x, dy: c.y, k: 1, r: c.r };
      let x = mix(q.dx, c.x, f), y = mix(q.dy, c.y, f) - Math.sin(f * Math.PI) * 34, k = mix(q.k, 1, f), r = mix(q.r, c.r, f), up = f > 0.5, sx = Math.abs(Math.cos(f * Math.PI));
      if (c.t1 && t > c.t1) { const z = sm((t - c.t1) / 450), W = P.spot[c.win]; x = mix(c.x + (c.pair || 0) * 104, W.dx, z); y = mix(c.y, W.dy, z); k = mix(1, W.k, z); r = mix(c.r, W.r, z); up = z < 0.5; sx = Math.abs(Math.cos(z * Math.PI)); }
      else if (c.pair) { const z = sm((t - c.pairAt) / 170); x += c.pair * z * 104; r = mix(r, c.pair * 0.05, z); }
      put(up ? face(c.k) : backs[G.deck], x, y, r, k * Math.max(0.04, sx), k, true);
    }
    if (window.SnapBurn.on) { bFrames++; if (!window.SnapBurn.draw(g, dt)) send("fps", { v: Math.round(bFrames / ((t - burned) / 1000)) }); }
    turnTick(t);
    const left = Math.max(0, P.endAt - t), T = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}`; if ($("time") && $("time").textContent !== T) $("time").textContent = T;
    raf = requestAnimationFrame(frame);
  }
  const flash = (id) => { const e = $(id); if (e) { e.classList.add("on"); setTimeout(() => e.classList.remove("on"), 160); } };
  const myTurn = () => alive() && G.turn === me() && G.pile < G.cap;
  /** กด F: ยังไม่ถึงเวลาก็จำไว้ แล้วเปิดให้ทันทีที่เปิดได้ */
  function flip() { flash("kF"); if (!alive()) return "ตกรอบแล้ว"; P.want = true; const go = myTurn() && now() >= P.canAt; turnTick(now()); return go ? "เปิดไพ่" : "จำไว้ รอถึงเวลา"; }
  /** ทุกเฟรม: ส่งปุ่มที่จำไว้ (เซิร์ฟไม่รับเพราะกำลังตัดสินคนตบ = ส่งซ้ำ) และแถบเวลาของคนที่ถึงตา */
  function turnTick(t) {
    const can = myTurn() && t >= P.canAt;
    if (P.want && can && !ask && t - P.sentAt > 400) { P.sentAt = t; send("flip", {}); }
    const k = $("kF"), l = $("tF"); if (k) { k.classList.toggle("dim", !can && !P.want); k.classList.toggle("wait", P.want); const s = P.want && !can ? "จำไว้แล้ว" : "เปิดไพ่"; if (l.textContent !== s) l.textContent = s; }
    const bar = $(`p${G.turn}`); if (bar) bar.lastChild.style.transform = `scaleX(${G.pile >= G.cap ? 0 : Math.max(0, Math.min(1, 1 - (t - P.canAt) / (G.auto || 4000))).toFixed(3)})`;
  }
  const late = (ms, p) => say(`<b>${nm(p)}</b>ตบก่อน คุณช้าไป ${sec(Math.max(10, ms))} วิ`, 1700);
  /** ตบใบที่ตาเห็นอยู่: ใบใหม่ยังไม่หงาย = หมายถึงใบก่อนหน้า */
  function slap() {
    flash("kS"); if (!alive()) return "ตกรอบแล้ว"; const t = now(); let n = P.seq; while (n > 0 && !(P.shown.get(n) <= t)) n--;
    if (P.hit && t - P.hit.at < 1500 && !P.hit.told) { P.hit.told = true; late(t - P.hit.t0, P.hit.p); return "ช้าไป"; }
    if (n < 1 || P.slapped >= n || G.pile < 1) return "ใบนี้ตบไปแล้ว";
    P.slapped = n; P.slapAt = t; sound("slap"); send("slap", { n, ms: Math.round(t - P.shown.get(n)) }); return "ตบ";
  }
  const live = (fn) => (d) => { if (G && P && G.phase === "play") fn(d); };
  const EV = {
    setup(d) { setup = d; join = null; G = null; render(); }, join(d) { join = d; setup = null; G = null; render(); }, top(d) { top = d; render(); },
    msg(d) { const e = $("toast"); e.textContent = d.msg; e.className = `on ${d.ok ? "" : "no"}`; clearTimeout(EV.t); EV.t = setTimeout(() => { e.className = ""; }, 3500); },
    state(d) {
      setup = join = null; G = d;
      if (d.phase === "play") { render(); if (!P || P.gid !== d.gid) { begin(); render(); } else { P.canAt = now() + d.canIn; hud(); } } else { P = null; ask = false; askBox(); window.SnapBurn.stop(); render(); }
    },
    card: live((d) => { const t = now(); P.seq = d.n; P.shown.set(d.n, t + SHOW); P.shown.delete(d.n - 5); P.hit = null; if (d.p === me()) { P.want = false; P.sentAt = 0; } add(d.k, d.p, t); setHands(d); G.pile = d.pile; hud(); sound("flip"); }),
    won: live((d) => {
      const t = now(), all = P.cards.filter((c) => !c.t1), last = all.slice(-2); last.forEach((c, i) => { c.pair = i ? 1 : -1; c.pairAt = t; });
      all.forEach((c, i) => { c.win = d.p; c.t1 = t + 850 + Math.min(i, 14) * 25; }); setHands(d); G.pile = 0; P.slapped = P.seq; hud();
      say(`<b>${nm(d.p)}</b>ตบเร็วสุด ${sec(d.ms)} วิ ได้ ${int(d.n)} ใบ`);
      if (P.sentAt) { P.want = false; P.sentAt = 0; }
      // บอกคนที่ตบไม่ทันว่าช้ากว่ากี่วินาที: กดไปแล้วบอกเลย กดหลังจากนี้บอกตอนกด
      const t0 = (P.shown.get(d.on) || t) + int(d.ms); if (d.p !== me() && alive()) { const did = P.slapAt >= t0 - int(d.ms); P.hit = { p: d.p, at: t, t0, told: did }; if (did) late(P.slapAt - t0, d.p); }
    }),
    wrong: live((d) => { setHands(d); G.pile = d.pile; hud(); const el = $(`p${d.p}`); if (el) { el.classList.add("fined"); setTimeout(() => el.classList.remove("fined"), 900); } if (d.p === me()) sound("wrong"); say(`<b>${nm(d.p)}</b>ตบผิด เสีย ${int(d.n)} ใบ`, 1300); }),
    burn: live((d) => {
      const list = P.cards.filter((c) => !c.t1).slice(-15); while (list.length < Math.min(15, d.n) && list.length) list.unshift({ ...list[0], x: 960 + (Math.random() - 0.5) * 64 });
      window.SnapBurn.start(list.map((c) => ({ im: face(c.k), x: c.x, y: c.y, r: c.r }))); burned = now(); bFrames = 0; P.cards = []; P.slapped = P.seq; setHands(d); G.pile = 0; hud(); sound("burn");
      const id = P.gid; setTimeout(() => { if (P && P.gid === id) say(`<b>กองไหม้</b>ไพ่ ${int(d.n)} ใบหายไป`, 1500, 525); }, 2300);
    }),
    out: live((d) => { for (const i of d.who || []) if (G.ps[i]) { G.ps[i].out = true; G.ps[i].n = 0; say(`<b>${nm(i)}</b>${d.left ? "ออกจากเกม" : "ไพ่หมด ตกรอบ"}`, 1500); } hud(); }),
    turn: live((d) => { setHands(d); hud(); }),
  };
  for (const [n, fn] of Object.entries(EV)) addEventListener(`s:${n}`, (e) => { let d = e.detail; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } } fn(d || {}); });

  // ---------------- ปุ่ม ----------------
  const once = (n, d) => { const t = Date.now(); if (t - sent < 500) return; sent = t; send(n, d); };
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-a]"); if (!el || el.disabled) return;
    const a = el.dataset.a, v = el.dataset.v; el.blur();
    if (a === "mode") pick.mode = v; else if (a === "lv") pick.lv = v; else if (a === "count") pick.count = Number(v); else if (a === "bet") pick.n = Number(v); else if (a === "add") pick.n = Math.max(1, pick.n + Number(v));
    else if (a === "help") help = true; else if (a === "nohelp") help = false; else if (a === "notop") top = null; else if (a === "top") return send("top", {});
    else if (a === "open") return once("open", { bet: pick.mode === "bet" ? pick.n : 0, bot: pick.mode === "bot" ? pick.lv : null, count: pick.count });
    else if (a === "accept") return once("accept", { id: join.id, bet: join.bet });
    else if (a === "start" || a === "leave") return once(a, {}); else if (a === "close") return send("close");
    else if (a === "pose") return once("pose", {});
    else if (a === "ask" || a === "noask") { ask = a === "ask"; return askBox(); }
    else if (a === "mute") { mute = !mute; try { localStorage.setItem("snapMute", mute ? "1" : "0"); } catch { /* จำไม่ได้ */ } el.textContent = mute ? "เปิดเสียง" : "ปิดเสียง"; return; }
    render();
  });
  document.addEventListener("input", (e) => { if (e.target.id !== "n") return; const c = e.target.value.replace(/\D/g, ""); if (c !== e.target.value) e.target.value = c; pick.n = int(c); const bad = betBad(); $("bad").innerHTML = bad; $("go").disabled = !!bad; });
  // อ่านตำแหน่งปุ่มก่อน ถ้าเกมไม่ส่งมาใช้ตัวอักษรหรือเลขปุ่มแทน แป้นไทย (ด) ก็กดได้
  const keyName = (e) => { const c = e.code || "", k = String(e.key || "").toLowerCase(), n = e.keyCode || e.which || 0; return c === "KeyF" || (!c && (k === "f" || k === "ด" || n === 70)) ? "F" : c === "Space" || (!c && (k === " " || k === "spacebar" || n === 32)) ? "Space" : c === "Escape" || k === "escape" || (!c && n === 27) ? "Esc" : ""; };
  const press = (k) => send("key", { k, r: ask ? "หน้า Esc เปิดอยู่" : k === "F" ? flip() : slap() });
  document.addEventListener("pointerdown", (e) => { const el = e.target.closest("[data-k]"); if (el && G && P && G.phase === "play" && !ask) { e.preventDefault(); press(el.dataset.k); } });
  document.addEventListener("keydown", (e) => {
    const play = G && P && G.phase === "play", k = keyName(e);
    if (play && (k === "F" || k === "Space")) { e.preventDefault(); if (!e.repeat) press(k); return; }
    if (k === "Esc" && !e.repeat) { if (help) help = false; else if (top) top = null; else if (play) { ask = !ask; send("key", { k, r: ask ? "เปิดหน้า Esc" : "กลับไปเล่น" }); return askBox(); } else if (!G) return send("close"); else return; render(); }
  });
  const scale = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); $("stage").style.transform = `scale(${k}) translate(-50%, -50%)`; };
  addEventListener("resize", scale); scale(); send("ready");
})();
